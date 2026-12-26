from collections.abc import Iterable

from fastapi import HTTPException
from sqlalchemy.orm import Session, selectinload

from app.models.custom_lists import CustomList, custom_list_games
from app.models.tierlist import TierCategory, TierItem, TierList
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_achievement import UserGameAchievement
from app.models.user_game_board import UserGameBoard
from app.models.user_game_session import UserGameSession
from app.services.custom_list_service import cleanup_empty_auto_lists
from app.services.storage import delete_stored_file


def collect_stored_urls_for_user_games(
    db: Session, user_game_ids: Iterable[str]
) -> list[str]:
    """Coleta URLs de capas customizadas e imagens de lousas vinculadas aos UserGames."""
    ids = [str(ug_id) for ug_id in user_game_ids if ug_id]
    if not ids:
        return []

    urls: list[str] = []
    for index in range(0, len(ids), 500):
        chunk = ids[index : index + 500]
        cover_rows = (
            db.query(UserGame.custom_cover_url)
            .filter(UserGame.id.in_(chunk), UserGame.custom_cover_url.isnot(None))
            .all()
        )
        for (cover_url,) in cover_rows:
            if cover_url:
                urls.append(str(cover_url))

        boards = (
            db.query(UserGameBoard.images_metadata)
            .filter(UserGameBoard.user_game_id.in_(chunk))
            .all()
        )
        for (images_meta,) in boards:
            if isinstance(images_meta, dict):
                for meta in images_meta.values():
                    if isinstance(meta, dict) and meta.get("url"):
                        urls.append(str(meta["url"]))

    return list(dict.fromkeys(urls))


def delete_user_games_bulk(
    db: Session,
    *,
    user_id: str,
    user_game_ids: Iterable[str],
    game_ids: Iterable[str],
) -> list[str]:
    """Remove UserGames e vínculos em listas, tierlists, sessões, conquistas e lousas.

    Retorna a lista de URLs no storage para remoção após ``db.commit()``.
    """
    ug_ids = list(dict.fromkeys(str(i) for i in user_game_ids if i))
    g_ids = list(dict.fromkeys(str(i) for i in game_ids if i))
    if not ug_ids:
        return []

    files_to_delete = collect_stored_urls_for_user_games(db, ug_ids)

    user_list_ids = db.query(CustomList.id).filter(CustomList.user_id == user_id)
    user_tier_category_ids = (
        db.query(TierCategory.id).join(TierList).filter(TierList.user_id == user_id)
    )

    for index in range(0, len(g_ids), 500):
        chunk = g_ids[index : index + 500]
        db.execute(
            custom_list_games.delete().where(
                custom_list_games.c.game_id.in_(chunk),
                custom_list_games.c.custom_list_id.in_(user_list_ids),
            )
        )
        db.query(TierItem).filter(
            TierItem.game_id.in_(chunk),
            TierItem.category_id.in_(user_tier_category_ids),
        ).delete(synchronize_session=False)

    for index in range(0, len(ug_ids), 500):
        chunk = ug_ids[index : index + 500]
        db.query(UserGameBoard).filter(UserGameBoard.user_game_id.in_(chunk)).delete(
            synchronize_session=False
        )
        db.query(UserGameSession).filter(UserGameSession.user_game_id.in_(chunk)).delete(
            synchronize_session=False
        )
        db.query(UserGameAchievement).filter(
            UserGameAchievement.user_game_id.in_(chunk)
        ).delete(synchronize_session=False)
        db.query(UserGame).filter(
            UserGame.user_id == user_id,
            UserGame.id.in_(chunk),
        ).delete(synchronize_session=False)

    return files_to_delete


def delete_stored_files_batch(urls: Iterable[str | None]) -> None:
    """Remove arquivos do storage de forma segura (best-effort)."""
    for file_url in urls:
        if file_url:
            delete_stored_file(file_url)


def remove_from_library(db_user_game: UserGame, current_user: User, db: Session) -> None:
    """Remove um jogo da biblioteca do utilizador, fazendo a limpeza de listas e do jogo manual."""
    game = db_user_game.game
    files_to_delete: list[str | None] = [db_user_game.custom_cover_url]

    if db_user_game.board and isinstance(db_user_game.board.images_metadata, dict):
        for meta in db_user_game.board.images_metadata.values():
            if isinstance(meta, dict) and meta.get("url"):
                files_to_delete.append(str(meta["url"]))

    lists = (
        db.query(CustomList)
        .options(selectinload(CustomList.list_games))
        .filter(CustomList.user_id == current_user.id)
        .all()
    )
    for lst in lists:
        if game in lst.games:
            lst.games.remove(game)

    cleanup_empty_auto_lists(current_user.id, db)

    if game.is_manual:
        if str(game.created_by) != str(current_user.id):
            raise HTTPException(status_code=403, detail="Você não pode remover este jogo.")
        files_to_delete.append(game.cover_url)
        db.delete(game)
    else:
        db.delete(db_user_game)

    db.commit()
    for file_url in files_to_delete:
        delete_stored_file(file_url)
