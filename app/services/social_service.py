from typing import List, Optional

from sqlalchemy import exists, func, select
from sqlalchemy.orm import Session, aliased, joinedload

from app.models.activity import Activity
from app.models.follow import Follow
from app.models.user import User
from app.schemas.game import GameResponse
from app.schemas.social import (
    ActivityResponse,
    FeedResponse,
    PaginatedActivities,
    RawgRelease,
    UserPublicProfile,
)
from app.services.game_provider import get_weekly_releases_rawg
from app.services.igdb_service import get_weekly_releases_igdb
from app.utils import safe_load_json_list


def _profile_query(db: Session, current_user: User):
    followers = aliased(Follow)
    following = aliased(Follow)
    current_follow = aliased(Follow)
    followers_count = (
        select(func.count())
        .select_from(followers)
        .where(followers.following_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    following_count = (
        select(func.count())
        .select_from(following)
        .where(following.follower_id == User.id)
        .correlate(User)
        .scalar_subquery()
    )
    is_following = exists().where(
        current_follow.follower_id == current_user.id,
        current_follow.following_id == User.id,
    )
    return db.query(
        User,
        followers_count.label("followers_count"),
        following_count.label("following_count"),
        is_following.label("is_following"),
    )


def _serialize_profile(row) -> UserPublicProfile:
    user, followers_count, following_count, is_following = row
    return UserPublicProfile(
        id=user.id,
        username=user.username,
        is_public=user.is_public,
        followers_count=followers_count,
        following_count=following_count,
        is_following=bool(is_following),
    )


def _can_view_profile(user: User, is_following: bool, current_user: User) -> bool:
    return bool(
        user.is_public
        or current_user.is_admin
        or is_following
        or str(user.id) == str(current_user.id)
    )


def search_users(
    query: str, current_user: User, db: Session, limit: int = 20
) -> List[UserPublicProfile]:
    """Busca usuários públicos pelo nome."""
    rows = (
        _profile_query(db, current_user)
        .filter(User.is_public, User.id != current_user.id, User.username.ilike(f"%{query}%"))
        .order_by(User.username, User.id)
        .limit(limit)
        .all()
    )
    return [_serialize_profile(row) for row in rows]


def get_user_profile(user_id: str, current_user: User, db: Session) -> UserPublicProfile:
    """Busca o perfil de um usuário, permitindo se for público, se eu sigo, ou se eu sou admin."""
    row = _profile_query(db, current_user).filter(User.id == user_id).first()
    if not row:
        return None
    user, _, _, is_following = row
    if not _can_view_profile(user, bool(is_following), current_user):
        return None  # Acesso negado
    return _serialize_profile(row)


def get_followers(
    user_id: str,
    current_user: User,
    db: Session,
    *,
    offset: int = 0,
    limit: int = 50,
) -> List[UserPublicProfile]:
    # Verificar acesso ao perfil primeiro
    profile = get_user_profile(user_id, current_user, db)
    if not profile:
        return []

    rows = (
        _profile_query(db, current_user)
        .join(Follow, Follow.follower_id == User.id)
        .filter(Follow.following_id == user_id)
        .order_by(Follow.created_at.desc(), User.id)
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [_serialize_profile(row) for row in rows]


def get_following(
    user_id: str,
    current_user: User,
    db: Session,
    *,
    offset: int = 0,
    limit: int = 50,
) -> List[UserPublicProfile]:
    # Verificar acesso ao perfil primeiro
    profile = get_user_profile(user_id, current_user, db)
    if not profile:
        return []

    rows = (
        _profile_query(db, current_user)
        .join(Follow, Follow.following_id == User.id)
        .filter(Follow.follower_id == user_id)
        .order_by(Follow.created_at.desc(), User.id)
        .offset(offset)
        .limit(limit)
        .all()
    )
    return [_serialize_profile(row) for row in rows]


def follow_user(user_id: str, current_user: User, db: Session) -> bool:
    """Segue um usuário público."""
    if str(user_id) == str(current_user.id):
        return False

    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        return False

    # Pode seguir se for público ou admin
    if not target_user.is_public and not current_user.is_admin:
        return False

    existing = (
        db.query(Follow)
        .filter(Follow.follower_id == current_user.id, Follow.following_id == user_id)
        .first()
    )

    if not existing:
        follow = Follow(follower_id=current_user.id, following_id=user_id)
        db.add(follow)

        # Gerar atividade de seguimento
        activity = Activity(
            user_id=str(current_user.id),
            game_id=None,
            action_type="FOLLOW",
            target_user_id=str(user_id),
        )
        db.add(activity)
        db.commit()
    return True


def unfollow_user(user_id: str, current_user: User, db: Session) -> bool:
    """Deixa de seguir um usuário."""
    existing = (
        db.query(Follow)
        .filter(Follow.follower_id == current_user.id, Follow.following_id == user_id)
        .first()
    )

    if existing:
        db.delete(existing)
        # Deleta atividades de seguimento correspondentes
        db.query(Activity).filter(
            Activity.user_id == current_user.id,
            Activity.target_user_id == user_id,
            Activity.action_type == "FOLLOW",
        ).delete(synchronize_session=False)
        db.commit()
    return True


def format_activities(
    raw_activities: List[Activity], db: Session, current_user: User
) -> List[ActivityResponse]:
    import json

    from app.models.user_game import UserGame

    # Pre-fetch user games for games mentioned in activities
    user_game_keys = {(act.user_id, act.game_id) for act in raw_activities if act.game_id}

    user_games_map = {}
    if user_game_keys:
        user_ids = {u_id for u_id, g_id in user_game_keys}
        game_ids = {g_id for u_id, g_id in user_game_keys}
        ugs = (
            db.query(UserGame)
            .filter(UserGame.user_id.in_(user_ids), UserGame.game_id.in_(game_ids))
            .all()
        )
        user_games_map = {(ug.user_id, ug.game_id): ug for ug in ugs}

    target_ids = {str(act.target_user_id) for act in raw_activities if act.target_user_id}
    target_profiles = {}
    if target_ids:
        for row in _profile_query(db, current_user).filter(User.id.in_(target_ids)).all():
            target_user, _, _, target_is_following = row
            if _can_view_profile(target_user, bool(target_is_following), current_user):
                target_profiles[str(target_user.id)] = _serialize_profile(row)

    activities_res = []
    for act in raw_activities:
        game_res = None
        if act.game_id and act.game:
            ug = user_games_map.get((act.user_id, act.game_id))
            cover_url = ug.custom_cover_url if (ug and ug.custom_cover_url) else act.game.cover_url
            game_res = GameResponse(
                id=act.game.id,
                external_id=act.game.external_id,
                title=act.game.title,
                cover_url=cover_url,
                release_year=act.game.release_year,
                platforms=safe_load_json_list(act.game.platforms),
                genres=safe_load_json_list(act.game.genres),
            )

        target_user_res = None
        if act.target_user_id and act.target_user:
            target_user_res = target_profiles.get(str(act.target_user_id))

        tierlist_id = str(act.tierlist_id) if act.tierlist_id else None
        tierlist_title = act.tierlist.title if (act.tierlist_id and act.tierlist) else None

        commentary = None
        context_val = act.context
        if act.action_type == "RATED" and context_val:
            if "{" in context_val:
                try:
                    parsed = json.loads(context_val)
                    if isinstance(parsed, dict):
                        context_val = str(parsed.get("rating"))
                        commentary = parsed.get("notes")
                except Exception:
                    pass

        activities_res.append(
            ActivityResponse(
                id=act.id,
                user_id=act.user.id,
                username=act.user.username,
                game=game_res,
                action_type=act.action_type,
                context=context_val,
                created_at=act.created_at,
                target_user=target_user_res,
                tierlist_id=tierlist_id,
                tierlist_title=tierlist_title,
                commentary=commentary,
            )
        )
    return activities_res


def get_my_activities(
    current_user: User,
    db: Session,
    year: Optional[int] = None,
    month: Optional[int] = None,
    page: int = 1,
    page_size: int = 10,
) -> PaginatedActivities:
    """Busca as atividades do próprio usuário logado com filtro opcional de ano e mês paginadas."""
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)
    target_year = year if year is not None else now.year
    target_month = month if month is not None else now.month

    start_date = datetime(target_year, target_month, 1, tzinfo=timezone.utc)
    if target_month == 12:
        end_date = datetime(target_year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        end_date = datetime(target_year, target_month + 1, 1, tzinfo=timezone.utc)

    base_query = db.query(Activity).filter(
        Activity.user_id == current_user.id,
        Activity.created_at >= start_date,
        Activity.created_at < end_date,
    )
    total = base_query.count()

    raw_activities = (
        base_query.options(
            joinedload(Activity.user),
            joinedload(Activity.game),
            joinedload(Activity.target_user),
            joinedload(Activity.tierlist),
        )
        .order_by(Activity.created_at.desc())
        .offset(max(0, page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    items = format_activities(raw_activities, db, current_user)
    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return PaginatedActivities(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_feed(
    current_user: User,
    db: Session,
    year: Optional[int] = None,
    month: Optional[int] = None,
    page: int = 1,
    page_size: int = 10,
    include_releases: bool = True,
) -> FeedResponse:
    """Busca as atividades dos usuários que eu sigo (paginadas) + lançamentos da semana."""

    # 1. Obter IDs que eu sigo
    following_ids = [
        value
        for (value,) in db.query(Follow.following_id)
        .filter(Follow.follower_id == current_user.id)
        .all()
    ]

    # 2. Buscar atividades recentes paginadas
    activities_items = []
    total = 0
    if following_ids:
        from datetime import datetime, timezone

        now = datetime.now(timezone.utc)
        target_year = year if year is not None else now.year
        target_month = month if month is not None else now.month

        start_date = datetime(target_year, target_month, 1, tzinfo=timezone.utc)
        if target_month == 12:
            end_date = datetime(target_year + 1, 1, 1, tzinfo=timezone.utc)
        else:
            end_date = datetime(target_year, target_month + 1, 1, tzinfo=timezone.utc)

        base_query = db.query(Activity).filter(
            Activity.user_id.in_(following_ids),
            Activity.created_at >= start_date,
            Activity.created_at < end_date,
        )
        total = base_query.count()

        raw_activities = (
            base_query.options(
                joinedload(Activity.user),
                joinedload(Activity.game),
                joinedload(Activity.target_user),
                joinedload(Activity.tierlist),
            )
            .order_by(Activity.created_at.desc())
            .offset(max(0, page - 1) * page_size)
            .limit(page_size)
            .all()
        )

        activities_items = format_activities(raw_activities, db, current_user)

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0
    paginated_activities = PaginatedActivities(
        items=activities_items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )

    rawg_releases = get_weekly_releases(db) if include_releases else []

    return FeedResponse(activities=paginated_activities, rawg_releases=rawg_releases)


def get_weekly_releases(db: Session) -> list[RawgRelease]:
    """Retorna os lançamentos semanais via IGDB (com fallback para RAWG)."""
    games = get_weekly_releases_igdb(db=db) or get_weekly_releases_rawg(db=db)
    return [RawgRelease(**game) for game in games]
