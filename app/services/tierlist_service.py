from sqlalchemy.orm import Session

from app.models.tierlist import TierCategory, TierList
from app.models.user_game import UserGame


def create_default_categories(tierlist_id: str, db: Session) -> None:
    """Semeia o pool e os 5 slots padrão (S/A/B/C/D) numa nova Tier List."""
    pool_category = TierCategory(
        tierlist_id=tierlist_id, name="__pool__", color="#cccccc", order_index=-1
    )
    db.add(pool_category)

    default_categories = [
        {"name": "S", "color": "#ff7f7f"},
        {"name": "A", "color": "#ffbf7f"},
        {"name": "B", "color": "#ffff7f"},
        {"name": "C", "color": "#7fff7f"},
        {"name": "D", "color": "#7fbfff"},
    ]

    for index, cat in enumerate(default_categories):
        category = TierCategory(
            tierlist_id=tierlist_id,
            name=cat["name"],
            color=cat["color"],
            order_index=index,
        )
        db.add(category)

    db.commit()


def enrich_tierlists_with_custom_covers(tierlists: list[TierList], db: Session) -> None:
    """Injeta custom_cover_url em lote para várias tier lists com 1 única query."""
    if not tierlists:
        return

    user_ids = list({str(tl.user_id) for tl in tierlists if tl.user_id})
    if not user_ids:
        return

    user_games_data = (
        db.query(UserGame.user_id, UserGame.game_id, UserGame.custom_cover_url)
        .filter(
            UserGame.user_id.in_(user_ids),
            UserGame.custom_cover_url.isnot(None),
        )
        .all()
    )

    custom_covers_by_user: dict[str, dict[str, str]] = {}
    for uid, game_id, custom_cover_url in user_games_data:
        if custom_cover_url and str(custom_cover_url).strip():
            custom_covers_by_user.setdefault(str(uid), {})[str(game_id)] = str(custom_cover_url)

    for tierlist in tierlists:
        covers = custom_covers_by_user.get(str(tierlist.user_id))
        if not covers:
            continue
        for category in tierlist.categories:
            for item in category.items:
                if item.game and str(item.game.id) in covers:
                    setattr(item.game, "custom_cover_url", covers[str(item.game.id)])


def enrich_tierlist_with_custom_covers(tierlist: TierList, db: Session) -> None:
    """Injeta custom_cover_url nos itens da tier list a partir dos dados de UserGame."""
    enrich_tierlists_with_custom_covers([tierlist], db)
