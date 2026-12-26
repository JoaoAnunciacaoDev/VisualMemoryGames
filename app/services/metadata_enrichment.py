from __future__ import annotations

import asyncio
import logging
import re
from difflib import SequenceMatcher
from typing import Any

from starlette.concurrency import run_in_threadpool

from app.database import SessionLocal
from app.models.game import Game
from app.services.game_identity import attach_provider_id
from app.services.igdb_service import search_games_on_igdb

logger = logging.getLogger("visualmemory.enrichment")

db_session_maker = SessionLocal
_ENRICH_BATCH_SIZE = 15
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def _normalize_title(title: str) -> str:
    return _NON_ALNUM_RE.sub(" ", (title or "").casefold()).strip()


def _pick_best_igdb_match(
    target_title: str, candidates: list[dict[str, Any]]
) -> dict[str, Any] | None:
    """Escolhe o melhor candidato IGDB validando similaridade de título."""
    if not candidates:
        return None
    norm_target = _normalize_title(target_title)
    if not norm_target:
        return None

    best_item: dict[str, Any] | None = None
    best_score = 0.0

    for item in candidates:
        cand_title = str(item.get("title") or "")
        norm_cand = _normalize_title(cand_title)
        if not norm_cand:
            continue
        if norm_cand == norm_target:
            return item
        ratio = SequenceMatcher(None, norm_target, norm_cand).ratio()
        # Pequeno bônus quando um título começa com o outro (ex.: subtítulo / edição)
        if norm_cand.startswith(norm_target) or norm_target.startswith(norm_cand):
            ratio = max(ratio, 0.85)
        if ratio > best_score:
            best_score = ratio
            best_item = item

    if best_item and best_score >= 0.78:
        return best_item
    return None


def _needs_enrichment(game: Game) -> bool:
    has_genres = bool(game.genres and game.genres != [] and game.genres != "[]")
    return not game.cover_url or not has_genres or not game.release_year


async def enrich_catalog_games_in_background(
    game_ids: list[str],
    *,
    search_fn=None,
) -> dict[str, int]:
    """Enriquece metadados (capa, gêneros, ano, IGDB ID) em lotes sem falhar o job por 1 miss."""
    unique_ids = list(dict.fromkeys(str(gid) for gid in game_ids if gid))
    if not unique_ids:
        return {"updated_count": 0, "not_found_count": 0, "error_count": 0}

    lookup = search_fn or search_games_on_igdb

    def load_targets() -> list[tuple[str, str]]:
        db = db_session_maker()
        try:
            targets: list[tuple[str, str]] = []
            for index in range(0, len(unique_ids), 500):
                chunk = unique_ids[index : index + 500]
                for game in db.query(Game).filter(Game.id.in_(chunk)).all():
                    if _needs_enrichment(game):
                        targets.append((str(game.id), game.title))
            return targets
        finally:
            db.close()

    targets = await run_in_threadpool(load_targets)
    if not targets:
        return {"updated_count": 0, "not_found_count": 0, "error_count": 0}

    updated_count = 0
    not_found_count = 0
    error_count = 0
    pending_batch: list[tuple[str, dict[str, Any]]] = []

    def persist_batch(batch: list[tuple[str, dict[str, Any]]]) -> int:
        if not batch:
            return 0
        session = db_session_maker()
        try:
            ids = [gid for gid, _ in batch]
            games_map = {
                str(game.id): game
                for game in session.query(Game).filter(Game.id.in_(ids)).all()
            }
            persisted = 0
            for gid, data in batch:
                game = games_map.get(gid)
                if not game:
                    continue
                changed = False
                if data.get("cover_url") and not game.cover_url:
                    game.cover_url = data["cover_url"]
                    changed = True
                if data.get("genres") and (
                    not game.genres or game.genres == [] or game.genres == "[]"
                ):
                    game.genres = data["genres"]
                    changed = True
                if data.get("release_year") and not game.release_year:
                    game.release_year = data["release_year"]
                    changed = True
                if data.get("platforms") and (
                    not game.platforms or game.platforms == [] or game.platforms == "[]"
                ):
                    game.platforms = data["platforms"]
                    changed = True
                ext_id = data.get("external_id")
                if ext_id is not None:
                    attach_provider_id(session, game, "igdb", ext_id)
                    if not game.external_id:
                        conflict = (
                            session.query(Game).filter(Game.external_id == ext_id).first()
                        )
                        if not conflict:
                            game.external_id = ext_id
                    changed = True
                if changed:
                    persisted += 1
            session.commit()
            return persisted
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    for game_id, title in targets:
        try:
            candidates = await run_in_threadpool(lookup, title, 5)
            match = _pick_best_igdb_match(title, candidates or [])
            if match:
                pending_batch.append((game_id, match))
            else:
                not_found_count += 1
        except Exception as exc:
            logger.warning("Erro ao enriquecer jogo '%s' na IGDB: %s", title, exc)
            error_count += 1

        if len(pending_batch) >= _ENRICH_BATCH_SIZE:
            updated_count += await run_in_threadpool(persist_batch, pending_batch)
            pending_batch = []

        await asyncio.sleep(0.35)

    if pending_batch:
        updated_count += await run_in_threadpool(persist_batch, pending_batch)

    if error_count > 0 and updated_count == 0 and not_found_count == 0:
        raise RuntimeError(f"Falha ao consultar IGDB para todos os {error_count} jogos.")

    return {
        "updated_count": updated_count,
        "not_found_count": not_found_count,
        "error_count": error_count,
    }
