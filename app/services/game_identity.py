from __future__ import annotations

from typing import TYPE_CHECKING, Iterable

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.game import Game
from app.models.game_provider_id import GameProviderId

if TYPE_CHECKING:
    from app.schemas.game import GameCreate

SUPPORTED_GAME_PROVIDERS = {"igdb", "rawg"}
PROVIDER_PRIORITY = {"igdb": 0, "rawg": 1}


def enrich_catalog_game(existing_game: Game, game: GameCreate) -> None:
    if game.cover_url and not existing_game.cover_url:
        existing_game.cover_url = game.cover_url
    if game.release_year and not existing_game.release_year:
        existing_game.release_year = game.release_year
    if game.platforms and not existing_game.platforms:
        existing_game.platforms = game.platforms
    if game.genres and not existing_game.genres:
        existing_game.genres = game.genres


def resolve_or_create_catalog_game(db: Session, game: GameCreate) -> tuple[Game, str | None]:
    """Localiza ou cria um jogo no catálogo dentro da transação atual (sem commit)."""
    clean_title = game.title.strip()
    provider = normalize_game_provider(game.source)

    # IDs externos só são únicos dentro do provedor. O vínculo com namespace é
    # autoritativo e evita tratar um ID IGDB como se fosse o mesmo ID da RAWG.
    provider_game = find_game_by_provider_id(db, provider, game.external_id)
    if provider_game:
        enrich_catalog_game(provider_game, game)
        return provider_game, provider

    # 1. Verifica se já existe o jogo por título exato (case-insensitive)
    existing_game = db.query(Game).filter(func.lower(Game.title) == clean_title.lower()).first()
    if existing_game:
        if game.external_id and not existing_game.external_id:
            conflict = db.query(Game).filter(Game.external_id == game.external_id).first()
            if not conflict:
                existing_game.external_id = game.external_id
        enrich_catalog_game(existing_game, game)
        owner = attach_provider_id(db, existing_game, provider, game.external_id)
        if owner.id != existing_game.id:
            enrich_catalog_game(owner, game)
            existing_game = owner
        return existing_game, provider

    # 2. Se não encontrou pelo título, verifica por external_id MAS garante que o título seja igual
    target_external_id = game.external_id
    if game.external_id:
        existing_by_ext = db.query(Game).filter(Game.external_id == game.external_id).first()
        if existing_by_ext:
            if existing_by_ext.title.strip().lower() == clean_title.lower():
                return existing_by_ext, None
            # Conflito de ID entre provedores diferentes com títulos diferentes
            target_external_id = None

    new_game = Game(
        external_id=target_external_id,
        title=clean_title,
        cover_url=game.cover_url,
        release_year=game.release_year,
        platforms=game.platforms,
        genres=game.genres,
        is_manual=False,
    )

    with db.begin_nested():
        db.add(new_game)
        db.flush()
        owner = attach_provider_id(db, new_game, provider, game.external_id)
        if owner.id != new_game.id:
            db.delete(new_game)
            db.flush()
            enrich_catalog_game(owner, game)
            return owner, provider

    return new_game, provider


def normalize_game_provider(provider: str | None) -> str | None:
    if not provider:
        return None
    normalized = provider.strip().casefold()
    return normalized if normalized in SUPPORTED_GAME_PROVIDERS else None


def find_game_by_provider_id(
    db: Session, provider: str | None, external_id: int | str | None
) -> Game | None:
    normalized = normalize_game_provider(provider)
    if not normalized or external_id is None:
        return None
    link = (
        db.query(GameProviderId)
        .filter(
            GameProviderId.provider == normalized,
            GameProviderId.external_id == str(external_id),
        )
        .first()
    )
    return link.game if link else None


def attach_provider_id(
    db: Session,
    game: Game,
    provider: str | None,
    external_id: int | str | None,
) -> Game:
    """Vincula um ID com namespace e retorna o jogo que é dono do vínculo.

    O retorno pode ser diferente de ``game`` quando o vínculo já existe. Isso
    permite que chamadores tratem concorrência sem violar a restrição única.
    """
    normalized = normalize_game_provider(provider)
    if not normalized or external_id is None:
        return game
    existing = find_game_by_provider_id(db, normalized, external_id)
    if existing:
        return existing
    db.add(
        GameProviderId(
            game_id=game.id,
            provider=normalized,
            external_id=str(external_id),
        )
    )
    return game


def provider_ids_for_games(
    db: Session, game_ids: Iterable[str]
) -> dict[str, tuple[str, int]]:
    ids = list(game_ids)
    if not ids:
        return {}
    links = (
        db.query(GameProviderId)
        .filter(
            GameProviderId.game_id.in_(ids),
            GameProviderId.provider.in_(SUPPORTED_GAME_PROVIDERS),
        )
        .all()
    )
    result: dict[str, tuple[str, int]] = {}
    for link in sorted(links, key=lambda item: PROVIDER_PRIORITY.get(item.provider, 99)):
        try:
            external_id = int(link.external_id)
        except (TypeError, ValueError):
            continue
        result.setdefault(link.game_id, (link.provider, external_id))
    return result
