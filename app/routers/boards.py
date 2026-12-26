import json
import os
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_owned_or_raise
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_board import UserGameBoard
from app.schemas.user_game_board import (
    BoardImageMetadata,
    BoardImageUploadResponse,
    BoardResponse,
    BoardUpdateRequest,
)
from app.security import get_current_user
from app.services.storage import (
    delete_stored_file,
    delete_stored_file_async,
    save_board_image,
)

router = APIRouter(prefix="/user-games", tags=["Game Boards"])

DEFAULT_MAX_JSON_BYTES = 2 * 1024 * 1024
DEFAULT_MAX_IMAGES_TOTAL_BYTES = 10 * 1024 * 1024


def _max_json_bytes() -> int:
    return max(64 * 1024, int(os.getenv("BOARD_MAX_JSON_BYTES", str(DEFAULT_MAX_JSON_BYTES))))


def _max_images_total_bytes() -> int:
    return max(
        256 * 1024,
        int(os.getenv("BOARD_MAX_IMAGES_TOTAL_BYTES", str(DEFAULT_MAX_IMAGES_TOTAL_BYTES))),
    )


def _default_scene() -> dict[str, Any]:
    return {
        "elements": [],
        "appState": {
            "viewBackgroundColor": "#ffffff",
            "gridModeEnabled": True,
            "gridSize": 20,
            "objectsSnapModeEnabled": True,
        },
    }


def _contains_inline_data_url(scene_json: dict[str, Any]) -> bool:
    files = scene_json.get("files")
    if isinstance(files, dict):
        for file_entry in files.values():
            if isinstance(file_entry, dict):
                data_url = file_entry.get("dataURL")
                if isinstance(data_url, str) and data_url.startswith("data:"):
                    return True
    return False


def _referenced_file_ids(scene_json: dict[str, Any]) -> set[str]:
    referenced: set[str] = set()
    elements = scene_json.get("elements")
    if isinstance(elements, list):
        for element in elements:
            if not isinstance(element, dict) or element.get("isDeleted"):
                continue
            file_id = element.get("fileId")
            if isinstance(file_id, str) and file_id.strip():
                referenced.add(file_id.strip())
    return referenced


def _build_board_response(
    user_game: UserGame, board: UserGameBoard | None, *, read_only: bool = False
) -> BoardResponse:
    quota_bytes = _max_images_total_bytes()
    if board is None:
        return BoardResponse(
            user_game_id=str(user_game.id),
            game_title=user_game.game.title if user_game.game else "Jogo",
            scene_json=_default_scene(),
            images_metadata={},
            images_total_bytes=0,
            images_quota_bytes=quota_bytes,
            version=0,
            updated_at=None,
            read_only=read_only,
        )

    raw_meta = board.images_metadata if isinstance(board.images_metadata, dict) else {}
    parsed_meta: dict[str, BoardImageMetadata] = {}
    for file_id, item in raw_meta.items():
        if isinstance(item, dict) and item.get("url"):
            parsed_meta[str(file_id)] = BoardImageMetadata(
                url=str(item["url"]),
                size_bytes=int(item.get("size_bytes", 0)),
                mime_type=str(item.get("mime_type", "image/webp")),
            )

    return BoardResponse(
        user_game_id=str(user_game.id),
        game_title=user_game.game.title if user_game.game else "Jogo",
        scene_json=board.scene_json if isinstance(board.scene_json, dict) else _default_scene(),
        images_metadata=parsed_meta,
        images_total_bytes=int(board.images_total_bytes or 0),
        images_quota_bytes=quota_bytes,
        version=int(board.version or 1),
        updated_at=board.updated_at,
        read_only=read_only,
    )


@router.get("/{user_game_id}/board", response_model=BoardResponse)
def get_user_game_board(
    user_game_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retorna a lousa digital do jogo (dono em modo edição, admin em modo leitura)."""
    if current_user.is_admin:
        db_user_game = db.query(UserGame).filter(UserGame.id == user_game_id).first()
        if not db_user_game:
            raise HTTPException(status_code=404, detail="Jogo não encontrado na biblioteca.")
    else:
        db_user_game = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)
    board = (
        db.query(UserGameBoard)
        .filter(UserGameBoard.user_game_id == db_user_game.id)
        .first()
    )
    read_only = str(db_user_game.user_id) != str(current_user.id)
    return _build_board_response(db_user_game, board, read_only=read_only)


@router.put("/{user_game_id}/board", response_model=BoardResponse)
def save_user_game_board(
    user_game_id: str,
    payload: BoardUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Salva a cena vetorial da lousa e limpa imagens que não são mais referenciadas."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)

    if _contains_inline_data_url(payload.scene_json):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Imagens em base64 não podem ser salvas diretamente no JSON da lousa.",
        )

    serialized_size = len(json.dumps(payload.scene_json, ensure_ascii=False).encode("utf-8"))
    if serialized_size > _max_json_bytes():
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="O tamanho da lousa excede o limite permitido na nuvem.",
        )

    board = (
        db.query(UserGameBoard)
        .filter(UserGameBoard.user_game_id == db_user_game.id)
        .first()
    )

    if board is None:
        board = UserGameBoard(
            user_game_id=db_user_game.id,
            scene_json=payload.scene_json,
            images_metadata={},
            images_total_bytes=0,
            version=1,
        )
        db.add(board)
        db.commit()
        db.refresh(board)
        return _build_board_response(db_user_game, board)

    if payload.expected_version is not None and board.version != payload.expected_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A lousa foi modificada em outra aba. Recarregue para sincronizar.",
        )

    referenced_ids = _referenced_file_ids(payload.scene_json)
    existing_meta = dict(board.images_metadata or {})
    kept_meta: dict[str, dict[str, Any]] = {}
    orphaned_urls: list[str] = []

    for file_id, meta in existing_meta.items():
        if file_id in referenced_ids:
            kept_meta[file_id] = meta
        elif isinstance(meta, dict) and meta.get("url"):
            orphaned_urls.append(str(meta["url"]))

    board.scene_json = payload.scene_json
    board.images_metadata = kept_meta
    board.images_total_bytes = sum(
        int(meta.get("size_bytes", 0)) for meta in kept_meta.values() if isinstance(meta, dict)
    )
    board.version += 1
    board.updated_at = datetime.now()

    db.commit()
    db.refresh(board)

    for url in orphaned_urls:
        delete_stored_file(url)

    return _build_board_response(db_user_game, board)


@router.post(
    "/{user_game_id}/board/images",
    response_model=BoardImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_board_image(
    user_game_id: str,
    file_id: str = Form(...),
    image_file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Faz upload de uma imagem da lousa respeitando a cota total em bytes por lousa."""
    clean_file_id = file_id.strip()
    if not clean_file_id or len(clean_file_id) > 128:
        raise HTTPException(status_code=400, detail="Identificador de arquivo inválido.")

    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)
    board = (
        db.query(UserGameBoard)
        .filter(UserGameBoard.user_game_id == db_user_game.id)
        .first()
    )
    if board is None:
        board = UserGameBoard(
            user_game_id=db_user_game.id,
            scene_json=_default_scene(),
            images_metadata={},
            images_total_bytes=0,
            version=1,
        )
        db.add(board)
        db.flush()

    quota_bytes = _max_images_total_bytes()
    current_meta = dict(board.images_metadata or {})
    previous_entry = current_meta.get(clean_file_id)
    previous_size = (
        int(previous_entry.get("size_bytes", 0)) if isinstance(previous_entry, dict) else 0
    )
    previous_url = (
        str(previous_entry["url"])
        if isinstance(previous_entry, dict) and previous_entry.get("url")
        else None
    )
    remaining_bytes = max(0, quota_bytes - (int(board.images_total_bytes or 0) - previous_size))

    url, size_bytes, mime_type = await save_board_image(
        image_file,
        user_game_id=str(db_user_game.id),
        max_remaining_bytes=remaining_bytes,
    )

    current_meta[clean_file_id] = {
        "url": url,
        "size_bytes": size_bytes,
        "mime_type": mime_type,
    }
    board.images_metadata = current_meta
    board.images_total_bytes = sum(
        int(meta.get("size_bytes", 0)) for meta in current_meta.values() if isinstance(meta, dict)
    )
    board.updated_at = datetime.now()

    try:
        db.commit()
    except Exception:
        db.rollback()
        await delete_stored_file_async(url)
        raise

    if previous_url and previous_url != url:
        await delete_stored_file_async(previous_url)

    return BoardImageUploadResponse(
        file_id=clean_file_id,
        url=url,
        mime_type=mime_type,
        size_bytes=size_bytes,
        images_total_bytes=board.images_total_bytes,
        images_quota_bytes=quota_bytes,
    )


@router.delete("/{user_game_id}/board", status_code=status.HTTP_204_NO_CONTENT)
def delete_user_game_board(
    user_game_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Remove a lousa digital e todas as imagens armazenadas para este jogo."""
    db_user_game: UserGame = get_owned_or_raise(UserGame, user_game_id, str(current_user.id), db)
    board = (
        db.query(UserGameBoard)
        .filter(UserGameBoard.user_game_id == db_user_game.id)
        .first()
    )
    if not board:
        return None

    urls_to_delete = [
        str(meta["url"])
        for meta in (board.images_metadata or {}).values()
        if isinstance(meta, dict) and meta.get("url")
    ]
    db.delete(board)
    db.commit()

    for url in urls_to_delete:
        delete_stored_file(url)
    return None
