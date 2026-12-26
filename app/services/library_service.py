from fastapi import HTTPException
from sqlalchemy.orm import Session, selectinload

from app.models.custom_lists import CustomList
from app.models.user import User
from app.models.user_game import UserGame
from app.services.custom_list_service import cleanup_empty_auto_lists
from app.services.storage import delete_stored_file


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
