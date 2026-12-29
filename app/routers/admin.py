from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.game import Game
from app.models.tierlist import TierList
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_achievement import UserGameAchievement
from app.models.user_game_board import UserGameBoard
from app.models.user_game_session import UserGameSession
from app.schemas.user import UserResponse
from app.security import get_current_admin
from app.services.library_service import (
    collect_stored_urls_for_user_games,
    delete_stored_files_batch,
)

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/stats", response_model=Dict[str, int])
def get_system_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Retorna estatísticas rápidas do sistema para o painel de administração."""
    total_users, active_users, inactive_users, admin_users = db.query(
        func.count(User.id),
        func.sum(case((User.is_deleted.is_(False), 1), else_=0)),
        func.sum(case((User.is_deleted.is_(True), 1), else_=0)),
        func.sum(case((User.is_admin.is_(True), 1), else_=0)),
    ).one()

    return {
        "total_users": total_users,
        "active_users": active_users,
        "inactive_users": inactive_users,
        "admin_users": admin_users,
    }


@router.get("/users", response_model=List[UserResponse])
def get_all_users(
    skip: int = Query(0, ge=0),
    offset: Optional[int] = Query(None, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: Optional[str] = Query(None, description="Busca por username ou email"),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Lista todos os usuários com suporte a paginação e busca textual."""
    query = db.query(User)

    if search:
        search_filter = f"%{search.strip().lower()}%"
        query = query.filter(
            (func.lower(User.username).like(search_filter))
            | (func.lower(User.email).like(search_filter))
        )

    # Ordenar por data de criação decrescente (mais novos primeiro)
    users = (
        query.order_by(User.created_at.desc())
        .offset(offset if offset is not None else skip)
        .limit(limit)
        .all()
    )
    return users


@router.post("/users/{user_id}/toggle-active", response_model=UserResponse)
def toggle_user_active(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Inverte o status de ativação/desativação (soft delete) de um usuário."""
    if user_id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode desativar sua própria conta de administrador.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado.")

    user.is_deleted = not user.is_deleted
    user.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None) if user.is_deleted else None
    user.token_version += 1

    db.commit()
    db.refresh(user)
    return user


@router.post("/users/{user_id}/toggle-admin", response_model=UserResponse)
def toggle_user_admin(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Inverte o privilégio de administrador de um usuário."""
    if user_id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode revogar seus próprios privilégios de administrador.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado.")

    user.is_admin = not user.is_admin
    db.commit()
    db.refresh(user)
    return user


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def hard_delete_user(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Exclui permanentemente um usuário e todos os seus dados vinculados."""
    if user_id == admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode excluir permanentemente seu próprio usuário ativo.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado.")

    user_game_ids = [
        str(ug_id)
        for (ug_id,) in db.query(UserGame.id).filter(UserGame.user_id == user.id).all()
    ]
    files_to_delete = collect_stored_urls_for_user_games(db, user_game_ids)
    manual_covers = (
        db.query(Game.cover_url)
        .filter(
            Game.is_manual.is_(True),
            Game.created_by == str(user.id),
            Game.cover_url.isnot(None),
        )
        .all()
    )
    files_to_delete.extend(str(url) for (url,) in manual_covers if url)

    db.delete(user)
    db.commit()

    if files_to_delete:
        delete_stored_files_batch(list(dict.fromkeys(files_to_delete)))
    return None


@router.get("/users/{user_id}/overview", response_model=Dict[str, Any])
def get_admin_user_overview(
    user_id: str,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Retorna visão completa (incluindo conteúdos privados) de um usuário para inspeção admin."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")

    tierlists = (
        db.query(TierList)
        .filter(TierList.user_id == user.id)
        .order_by(TierList.title.asc())
        .all()
    )
    boards = (
        db.query(UserGameBoard, UserGame)
        .join(UserGame, UserGame.id == UserGameBoard.user_game_id)
        .options(joinedload(UserGame.game))
        .filter(UserGame.user_id == user.id)
        .order_by(UserGameBoard.updated_at.desc())
        .all()
    )
    total_games_count = (
        db.query(func.count(UserGame.id))
        .filter(UserGame.user_id == user.id)
        .scalar()
        or 0
    )
    library_games = (
        db.query(UserGame)
        .options(joinedload(UserGame.game))
        .filter(UserGame.user_id == user.id)
        .order_by(UserGame.id.asc())
        .limit(100)
        .all()
    )
    sessions_count = (
        db.query(func.count(UserGameSession.id))
        .join(UserGame, UserGame.id == UserGameSession.user_game_id)
        .filter(UserGame.user_id == user.id)
        .scalar()
        or 0
    )
    achievements_count = (
        db.query(func.count(UserGameAchievement.id))
        .join(UserGame, UserGame.id == UserGameAchievement.user_game_id)
        .filter(UserGame.user_id == user.id)
        .scalar()
        or 0
    )

    return {
        "user": {
            "id": str(user.id),
            "username": user.username,
            "email": user.email,
            "is_public": user.is_public,
            "sessions_public": user.sessions_public,
            "achievements_public": user.achievements_public,
            "is_admin": user.is_admin,
            "is_deleted": user.is_deleted,
        },
        "counts": {
            "games": int(total_games_count),
            "tierlists": len(tierlists),
            "boards": len(boards),
            "sessions": int(sessions_count),
            "achievements": int(achievements_count),
        },
        "tierlists": [
            {
                "id": str(tl.id),
                "title": tl.title,
                "is_public": bool(tl.is_public),
            }
            for tl in tierlists
        ],
        "boards": [
            {
                "user_game_id": str(ug.id),
                "game_title": ug.game.title if ug.game else "Jogo",
                "images_total_bytes": int(board.images_total_bytes or 0),
                "updated_at": board.updated_at.isoformat() if board.updated_at else None,
            }
            for board, ug in boards
        ],
        "games": [
            {
                "id": str(ug.id),
                "title": ug.game.title if ug.game else "Jogo",
                "status": ug.status,
                "rating": ug.rating,
                "hours_played": ug.hours_played,
            }
            for ug in library_games
        ],
    }
