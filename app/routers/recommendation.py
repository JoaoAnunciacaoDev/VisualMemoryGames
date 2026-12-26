from typing import Dict, List

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.security import get_current_user
from app.services.game_provider import get_game_details_rawg
from app.services.igdb_service import get_game_details_igdb
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/users/me/recommendations", tags=["Recommendations"])


@router.get("", response_model=List[Dict])
def get_recommendations(
    refresh: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retorna carrosséis de recomendações baseados no perfil do usuário (IGDB-first)."""
    service = RecommendationService(db, current_user.id)
    return service.get_all_recommendations(refresh=refresh)


@router.get("/game-details/{external_id}", response_model=Dict)
def get_game_recommendation_details(
    external_id: int,
    source: str | None = Query(default=None, pattern="^(igdb|rawg|catalog)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Busca detalhes estendidos (sinopse, nota 0-10, trailer YouTube, lojas) no IGDB."""
    if source == "rawg":
        return get_game_details_rawg(external_id, source="rawg")
    return get_game_details_igdb(external_id, db=db)
