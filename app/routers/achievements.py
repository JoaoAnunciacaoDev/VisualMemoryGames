from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_owned_or_raise
from app.models.steam_account import SteamAccount
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_achievement import UserGameAchievement
from app.schemas.user_game_achievement import (
    AchievementListResponse,
    AchievementSummaryResponse,
    SteamAchievementSyncRequest,
    SteamAchievementSyncResponse,
    UserGameAchievementBulkCreate,
    UserGameAchievementCreate,
    UserGameAchievementResponse,
    UserGameAchievementUpdate,
)
from app.security import get_current_user
from app.services.steam import SteamService

router = APIRouter(prefix="/user-games", tags=["Achievements"])
steam_service = SteamService()


def _build_summary(items: List[UserGameAchievement]) -> AchievementSummaryResponse:
    total = len(items)
    unlocked = sum(1 for item in items if item.is_unlocked)
    base_items = [item for item in items if item.content_scope == "base"]
    dlc_items = [item for item in items if item.content_scope == "dlc"]
    return AchievementSummaryResponse(
        total=total,
        unlocked=unlocked,
        base_total=len(base_items),
        base_unlocked=sum(1 for item in base_items if item.is_unlocked),
        dlc_total=len(dlc_items),
        dlc_unlocked=sum(1 for item in dlc_items if item.is_unlocked),
    )


def _get_accessible_user_game(user_game_id: str, current_user: User, db: Session) -> UserGame:
    """Permite acesso ao dono, a admins ou a visitantes se conquistas forem públicas."""
    db_user_game = db.query(UserGame).filter(UserGame.id == user_game_id).first()
    if not db_user_game:
        raise HTTPException(status_code=404, detail="Jogo não encontrado na biblioteca.")

    target_user = db_user_game.user
    if str(target_user.id) == str(current_user.id) or current_user.is_admin:
        return db_user_game

    if not target_user.achievements_public:
        raise HTTPException(status_code=403, detail="Sem permissão para ver estas conquistas.")

    from app.models.follow import Follow

    is_following = (
        db.query(Follow)
        .filter(Follow.follower_id == current_user.id, Follow.following_id == target_user.id)
        .first()
        is not None
    )
    if not target_user.is_public and not is_following:
        raise HTTPException(status_code=403, detail="Sem permissão para ver estas conquistas.")
    return db_user_game


@router.get("/{user_game_id}/achievements", response_model=AchievementListResponse)
def list_user_game_achievements(
    user_game_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista todas as conquistas de um jogo da biblioteca e o resumo de progresso."""
    db_user_game = _get_accessible_user_game(user_game_id, current_user, db)
    items = (
        db.query(UserGameAchievement)
        .filter(UserGameAchievement.user_game_id == db_user_game.id)
        .order_by(
            UserGameAchievement.is_unlocked.asc(),
            UserGameAchievement.content_scope.asc(),
            UserGameAchievement.created_at.asc(),
        )
        .all()
    )
    return AchievementListResponse(
        items=[UserGameAchievementResponse.model_validate(item) for item in items],
        summary=_build_summary(items),
        steam_appid=db_user_game.game.steam_appid if db_user_game.game else None,
    )


@router.post(
    "/{user_game_id}/achievements",
    response_model=UserGameAchievementResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_user_game_achievement(
    user_game_id: str,
    payload: UserGameAchievementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Adiciona uma conquista manual a um jogo da biblioteca."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)

    entry = UserGameAchievement(
        user_game_id=db_user_game.id,
        name=payload.name,
        description=payload.description,
        is_unlocked=payload.is_unlocked,
        unlocked_at=datetime.now() if payload.is_unlocked else None,
        content_scope=payload.content_scope,
        dlc_name=payload.dlc_name if payload.content_scope == "dlc" else None,
        play_mode=payload.play_mode,
        source="manual",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.post(
    "/{user_game_id}/achievements/bulk",
    response_model=List[UserGameAchievementResponse],
    status_code=status.HTTP_201_CREATED,
)
def bulk_create_user_game_achievements(
    user_game_id: str,
    payload: UserGameAchievementBulkCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Adiciona múltiplas conquistas manuais em lote."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)

    now = datetime.now()
    entries = [
        UserGameAchievement(
            user_game_id=db_user_game.id,
            name=item.name,
            description=item.description,
            is_unlocked=item.is_unlocked,
            unlocked_at=now if item.is_unlocked else None,
            content_scope=item.content_scope,
            dlc_name=item.dlc_name if item.content_scope == "dlc" else None,
            play_mode=item.play_mode,
            source="manual",
        )
        for item in payload.items
    ]
    db.add_all(entries)
    db.commit()
    for entry in entries:
        db.refresh(entry)
    return entries


@router.put(
    "/{user_game_id}/achievements/{achievement_id}",
    response_model=UserGameAchievementResponse,
)
def update_user_game_achievement(
    user_game_id: str,
    achievement_id: str,
    payload: UserGameAchievementUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Atualiza status, descrição ou classificação (Base/DLC, modo) de uma conquista."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)

    entry = (
        db.query(UserGameAchievement)
        .filter(
            UserGameAchievement.id == achievement_id,
            UserGameAchievement.user_game_id == db_user_game.id,
        )
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Conquista não encontrada.")

    update_data = payload.model_dump(exclude_unset=True)
    if "is_unlocked" in update_data:
        new_unlocked = bool(update_data["is_unlocked"])
        if new_unlocked and not entry.is_unlocked:
            entry.unlocked_at = datetime.now()
        elif not new_unlocked:
            entry.unlocked_at = None

    for key, value in update_data.items():
        setattr(entry, key, value)

    if entry.content_scope == "base":
        entry.dlc_name = None

    entry.updated_at = datetime.now()
    db.commit()
    db.refresh(entry)
    return entry


@router.delete(
    "/{user_game_id}/achievements/{achievement_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_user_game_achievement(
    user_game_id: str,
    achievement_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Remove uma conquista do jogo."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)
    entry = (
        db.query(UserGameAchievement)
        .filter(
            UserGameAchievement.id == achievement_id,
            UserGameAchievement.user_game_id == db_user_game.id,
        )
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Conquista não encontrada.")

    db.delete(entry)
    db.commit()
    return None


@router.post(
    "/{user_game_id}/achievements/sync-steam",
    response_model=SteamAchievementSyncResponse,
)
async def sync_steam_achievements(
    user_game_id: str,
    payload: SteamAchievementSyncRequest = SteamAchievementSyncRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Importa conquistas da Steam API (e sincroniza progresso se houver conta Steam conectada)."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)
    game = db_user_game.game

    appid = payload.steam_appid or (game.steam_appid if game else None)
    if not appid and game and game.title:
        appid = await steam_service.search_steam_appid(game.title, db=db)

    if not appid:
        raise HTTPException(
            status_code=404,
            detail=(
                "Não foi possível encontrar este jogo na Steam automaticamente. "
                "Informe o AppID da Steam ou adicione as conquistas manualmente."
            ),
        )

    schema_items = await steam_service.get_game_achievement_schema(
        appid, lang=payload.language, db=db
    )
    if not schema_items:
        raise HTTPException(
            status_code=404,
            detail="Nenhuma conquista encontrada na Steam para este jogo.",
        )

    # Se o usuário possui contas Steam conectadas, tenta puxar o progresso desbloqueado
    player_progress: dict[str, tuple[bool, datetime | None]] = {}
    steam_accounts = (
        db.query(SteamAccount).filter(SteamAccount.user_id == current_user.id).all()
    )
    for account in steam_accounts:
        progress = await steam_service.get_player_achievements_map(str(account.steam_id), appid)
        if progress:
            player_progress = progress
            break

    existing_rows = (
        db.query(UserGameAchievement)
        .filter(UserGameAchievement.user_game_id == db_user_game.id)
        .all()
    )
    existing_by_key = {
        row.external_key: row for row in existing_rows if row.external_key
    }

    added_count = 0
    updated_count = 0
    now = datetime.now()

    for item in schema_items:
        ext_key = item["external_key"]
        progress_entry = player_progress.get(ext_key)
        existing = existing_by_key.get(ext_key)

        if existing:
            changed = False
            if item["name"] and existing.name != item["name"]:
                existing.name = item["name"]
                changed = True
            if item["description"] and not existing.description:
                existing.description = item["description"]
                changed = True
            if item["icon_url"] and existing.icon_url != item["icon_url"]:
                existing.icon_url = item["icon_url"]
                changed = True
            if progress_entry and progress_entry[0] and not existing.is_unlocked:
                existing.is_unlocked = True
                existing.unlocked_at = progress_entry[1] or now
                changed = True
            if changed:
                existing.updated_at = now
                updated_count += 1
        else:
            unlocked = bool(progress_entry and progress_entry[0])
            unlocked_at = (progress_entry[1] or now) if unlocked else None
            db.add(
                UserGameAchievement(
                    user_game_id=db_user_game.id,
                    external_key=ext_key,
                    name=item["name"],
                    description=item["description"],
                    icon_url=item["icon_url"],
                    is_unlocked=unlocked,
                    unlocked_at=unlocked_at,
                    content_scope="base",
                    play_mode="singleplayer",
                    source="steam",
                )
            )
            added_count += 1

    db.commit()

    all_items = (
        db.query(UserGameAchievement)
        .filter(UserGameAchievement.user_game_id == db_user_game.id)
        .all()
    )
    return SteamAchievementSyncResponse(
        steam_appid=appid,
        added_count=added_count,
        updated_count=updated_count,
        synced_player_progress=bool(player_progress),
        summary=_build_summary(all_items),
    )
