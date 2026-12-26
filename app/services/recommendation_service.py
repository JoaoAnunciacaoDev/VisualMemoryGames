import json
import os
import random
from typing import Dict, List, Optional, Set

from sqlalchemy import String, cast, or_
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Session, joinedload

from app.models.game import Game
from app.models.user_game import UserGame
from app.services.external_cache import build_cache_key, get_cached, set_cached
from app.services.game_identity import provider_ids_for_games
from app.services.igdb_service import (
    fetch_igdb_recommendation_pools,
    resolve_igdb_similar_game_ids,
)

RECOMMENDATION_CACHE_TTL_SECONDS = 6 * 3600


def parse_json_list(field) -> List:
    """Deserializa com segurança campos JSON que podem vir
    como string ou lista dependendo do driver do banco."""
    if not field:
        return []
    if isinstance(field, list):
        return field
    if isinstance(field, str):
        try:
            parsed = json.loads(field)
            if isinstance(parsed, list):
                return parsed
        except Exception:
            pass
    return []


def _format_local_games(games: List[Game]) -> List[Dict]:
    return [
        {
            "id": g.id,
            "external_id": getattr(g, "_recommendation_external_id", g.external_id),
            "title": g.title,
            "cover_url": g.cover_url,
            "igdb_url": None,
            "genres": parse_json_list(g.genres),
            "release_year": g.release_year,
            "platforms": parse_json_list(g.platforms),
            "rating": None,
            "source": getattr(g, "_recommendation_source", "catalog"),
        }
        for g in games
    ]


def _format_igdb_recommendation(item: Dict) -> Dict:
    ext_id = int(item["external_id"])
    return {
        "id": f"igdb-{ext_id}",
        "external_id": ext_id,
        "title": item["title"],
        "cover_url": item.get("cover_url"),
        "igdb_url": item.get("igdb_url"),
        "genres": item.get("genres") or [],
        "release_year": item.get("release_year"),
        "platforms": item.get("platforms") or [],
        "rating": item.get("rating"),
        "source": "igdb",
    }


class RecommendationService:
    def __init__(self, db: Session, user_id: str):
        self.db = db
        self.user_id = user_id
        user_games = (
            self.db.query(UserGame)
            .options(joinedload(UserGame.game))
            .filter(UserGame.user_id == self.user_id)
            .all()
        )
        self.user_games = [ug for ug in user_games if ug.game is not None]
        self.owned_game_ids = {ug.game_id for ug in self.user_games}
        self.owned_external_ids = {
            ug.game.external_id for ug in self.user_games if ug.game.external_id
        }
        self.owned_titles = {
            ug.game.title.strip().casefold() for ug in self.user_games if ug.game.title
        }
        self.provider_ids_by_game = provider_ids_for_games(self.db, self.owned_game_ids)
        self.owned_provider_ids = set(self.provider_ids_by_game.values())
        self.genre_weights = self._build_genre_weights()

    @staticmethod
    def _user_game_strength(user_game: UserGame) -> tuple:
        """Ordena sinais explícitos antes de tempo de jogo, de forma estável."""
        return (
            1 if user_game.favorite else 0,
            float(user_game.rating or 0),
            1 if user_game.platinum_at else 0,
            float(user_game.hours_played or 0),
            user_game.game.title.casefold(),
        )

    def _build_genre_weights(self) -> Dict[str, float]:
        weights: Dict[str, float] = {}
        status_weights = {
            "Jogando": 1.5,
            "Zerado": 2.0,
            "Platinado": 3.0,
            "Abandonado": -1.5,
        }
        for user_game in self.user_games:
            signal = 1.0
            signal += 3.0 if user_game.favorite else 0.0
            signal += min(2.0, max(0.0, float(user_game.rating or 0)) / 5.0)
            signal += 2.0 if user_game.platinum_at else 0.0
            signal += status_weights.get(user_game.status, 0.0)
            for genre in parse_json_list(user_game.game.genres):
                key = str(genre).casefold()
                weights[key] = weights.get(key, 0.0) + signal
        return weights

    def _candidate_score(self, game: Game, target_genres: List[str]) -> tuple:
        game_genres = {str(genre).casefold() for genre in parse_json_list(game.genres)}
        target = {genre.casefold() for genre in target_genres}
        target_score = sum(self.genre_weights.get(genre, 1.0) for genre in game_genres & target)
        profile_score = sum(self.genre_weights.get(genre, 0.0) for genre in game_genres)
        metadata_score = int(bool(game.cover_url)) + int(bool(game.release_year))
        return (
            target_score,
            profile_score,
            len(game_genres & target),
            metadata_score,
            game.release_year or 0,
            game.title.casefold(),
        )

    def _pick_distinct_anchor(
        self, candidates: List[UserGame], used_game_ids: Set[str]
    ) -> Optional[Game]:
        available = [ug for ug in candidates if ug.game_id not in used_game_ids]
        if not available:
            return None
        chosen = max(available, key=self._user_game_strength).game
        used_game_ids.add(chosen.id)
        return chosen

    def _igdb_id_for_game(self, game: Game) -> Optional[int]:
        identity = self.provider_ids_by_game.get(game.id)
        if identity and identity[0] == "igdb":
            return identity[1]
        return None

    def get_local_games_by_genres(
        self,
        genres: List[str],
        count: int = 10,
        exclude_titles: Optional[Set[str]] = None,
        exclude_game_ids: Optional[Set[str]] = None,
    ) -> List[Game]:
        """Fallback local caso o IGDB esteja indisponível."""
        if not genres:
            return []

        if self.db.bind is not None and self.db.bind.dialect.name == "postgresql":
            clauses = [cast(Game.genres, JSONB).contains([genre]) for genre in genres]
        else:
            clauses = []
            for genre in genres:
                clauses.append(cast(Game.genres, String).ilike(f'%"{genre}"%'))
                clauses.append(cast(Game.genres, String).ilike(f"%{genre}%"))

        query = self.db.query(Game).filter(~Game.id.in_(self.owned_game_ids))
        if exclude_game_ids:
            query = query.filter(~Game.id.in_(exclude_game_ids))
        if clauses:
            query = query.filter(or_(*clauses))

        candidate_limit = max(count, min(200, int(os.getenv("RECOMMENDATION_CANDIDATES", "100"))))
        candidates = query.order_by(Game.id).limit(candidate_limit).all()
        if exclude_titles:
            candidates = [
                g for g in candidates if g.title.strip().casefold() not in exclude_titles
            ]
        ranked = sorted(
            candidates,
            key=lambda game: self._candidate_score(game, genres),
            reverse=True,
        )
        selected = ranked[:count]
        identities = provider_ids_for_games(self.db, (game.id for game in selected))
        for game in selected:
            identity = identities.get(game.id)
            if identity:
                game._recommendation_source = identity[0]
                game._recommendation_external_id = identity[1]
        return selected

    def _build_categories(self) -> List[Dict]:
        used_anchor_ids: Set[str] = set()
        categories: List[Dict] = []

        favorites = [ug for ug in self.user_games if ug.favorite]
        if ref := self._pick_distinct_anchor(favorites, used_anchor_ids):
            categories.append(
                {
                    "id": "favorites",
                    "title": f"Semelhantes a {ref.title} (seu favorito):",
                    "genres": parse_json_list(ref.genres),
                    "ref_game": ref,
                }
            )

        platinum = [ug for ug in self.user_games if ug.platinum_at]
        if ref := self._pick_distinct_anchor(platinum, used_anchor_ids):
            categories.append(
                {
                    "id": "platinum",
                    "title": f"Já que você platinou {ref.title}, experimente:",
                    "genres": parse_json_list(ref.genres),
                    "ref_game": ref,
                }
            )

        playing = [ug for ug in self.user_games if ug.status == "Jogando"]
        if ref := self._pick_distinct_anchor(playing, used_anchor_ids):
            categories.append(
                {
                    "id": "playing",
                    "title": f"Porque você está jogando {ref.title}:",
                    "genres": parse_json_list(ref.genres),
                    "ref_game": ref,
                }
            )

        high_rated = [ug for ug in self.user_games if ug.rating is not None and ug.rating >= 7.0]
        if ref := self._pick_distinct_anchor(high_rated, used_anchor_ids):
            categories.append(
                {
                    "id": "rated",
                    "title": f"Baseado na sua nota de {ref.title}:",
                    "genres": parse_json_list(ref.genres),
                    "ref_game": ref,
                }
            )

        positive_genres = {
            genre: weight for genre, weight in self.genre_weights.items() if weight > 0
        }
        if positive_genres:
            display_names = {
                str(genre).casefold(): str(genre)
                for ug in self.user_games
                for genre in parse_json_list(ug.game.genres)
            }
            top_genres = sorted(
                positive_genres.items(),
                key=lambda item: (-item[1], item[0]),
            )[:3]
            target_genres = [display_names.get(name, name) for name, _ in top_genres]
            genre_str = " e ".join(target_genres)
            categories.append(
                {
                    "id": "genres",
                    "title": f"Baseado nos seus gêneros favoritos ({genre_str}):",
                    "genres": target_genres,
                    "ref_game": None,
                }
            )

        return categories

    def get_all_recommendations(self, *, refresh: bool = False) -> List[Dict]:
        fingerprint = [
            (ug.game_id, ug.status, ug.favorite, ug.rating, str(ug.platinum_at))
            for ug in sorted(self.user_games, key=lambda item: item.game_id)
        ]
        cache_key = build_cache_key("ranking-v4", self.user_id, fingerprint)
        if not refresh:
            cached = get_cached("recommendations", cache_key, db=self.db)
            if cached is not None:
                return cached

        categories = self._build_categories()
        if not categories:
            set_cached(
                "recommendations",
                cache_key,
                [],
                ttl_seconds=RECOMMENDATION_CACHE_TTL_SECONDS,
                db=self.db,
            )
            return []

        # 1. Resolver similar_games no IGDB em 1 único multiquery para os jogos-âncora
        anchors = [
            {
                "cat_id": cat["id"],
                "igdb_id": self._igdb_id_for_game(cat["ref_game"]),
                "title": cat["ref_game"].title,
            }
            for cat in categories
            if cat.get("ref_game") is not None
        ]
        similar_ids_by_cat = resolve_igdb_similar_game_ids(anchors, db=self.db)

        # 2. Buscar todos os candidatos (similares + gêneros favoritos) em 1 único multiquery
        favorite_genres = next(
            (cat["genres"] for cat in categories if cat["id"] == "genres"),
            [],
        )
        igdb_pools = fetch_igdb_recommendation_pools(
            similar_ids_by_cat,
            favorite_genres,
            page_size=25,
            db=self.db,
        )

        # 3. Montar carrosséis desduplicados (sem gravar nada na tabela games!)
        seen_igdb_ids: Set[int] = {
            ext_id for provider, ext_id in self.owned_provider_ids if provider == "igdb"
        }
        seen_titles: Set[str] = set(self.owned_titles)
        seen_local_game_ids: Set[str] = set(self.owned_game_ids)

        final_carousels: List[Dict] = []
        for cat in categories:
            cat_id = cat["id"]
            pool = list(igdb_pools.get(cat_id) or [])
            if refresh and len(pool) > 3:
                # Mantém qualidade mas oferece variedade ao atualizar manualmente
                random.shuffle(pool)

            selected: List[Dict] = []
            for item in pool:
                ext_id = int(item["external_id"])
                norm_title = str(item.get("title") or "").strip().casefold()
                if not norm_title or ext_id in seen_igdb_ids or norm_title in seen_titles:
                    continue
                seen_igdb_ids.add(ext_id)
                seen_titles.add(norm_title)
                selected.append(_format_igdb_recommendation(item))
                if len(selected) >= 10:
                    break

            # Fallback local apenas se o IGDB não retornou resultados para esta categoria
            if not selected and cat.get("genres"):
                local_games = self.get_local_games_by_genres(
                    cat["genres"],
                    count=10,
                    exclude_titles=seen_titles,
                    exclude_game_ids=seen_local_game_ids,
                )
                for game in local_games:
                    seen_local_game_ids.add(game.id)
                    seen_titles.add(game.title.strip().casefold())
                selected = _format_local_games(local_games)

            if selected:
                final_carousels.append(
                    {
                        "title": cat["title"],
                        "games": selected,
                    }
                )

        set_cached(
            "recommendations",
            cache_key,
            final_carousels,
            ttl_seconds=RECOMMENDATION_CACHE_TTL_SECONDS,
            db=self.db,
        )
        return final_carousels
