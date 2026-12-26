import logging
import math
import os
import time
from typing import TYPE_CHECKING, Dict, List, Optional

from app.services.external_cache import build_cache_key, get_cached, set_cached
from app.services.http_client import request_sync

if TYPE_CHECKING:
    from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

TWITCH_CLIENT_ID = os.getenv("TWITCH_CLIENT_ID") or os.getenv("IGDB_CLIENT_ID")
TWITCH_CLIENT_SECRET = os.getenv("TWITCH_CLIENT_SECRET") or os.getenv("IGDB_CLIENT_SECRET")

# Cache em memória para o Token de Acesso da Twitch
_token_cache: Dict[str, str | float] = {
    "access_token": "",
    "expires_at": 0.0,
}

# IDs estáveis do endpoint /genres da IGDB. Alguns catálogos usam categorias
# mais amplas (por exemplo, RAWG usa "Action"), então elas são traduzidas para
# os gêneros IGDB mais próximos em vez de fazer um filtro textual inválido.
_IGDB_GENRE_IDS: Dict[str, tuple[int, ...]] = {
    "point-and-click": (2,),
    "fighting": (4,),
    "shooter": (5,),
    "music": (7,),
    "platform": (8,),
    "platformer": (8,),
    "puzzle": (9,),
    "racing": (10,),
    "real time strategy (rts)": (11,),
    "rts": (11,),
    "role-playing (rpg)": (12,),
    "role-playing games (rpg)": (12,),
    "rpg": (12,),
    "simulator": (13,),
    "simulation": (13,),
    "sport": (14,),
    "sports": (14,),
    "strategy": (15,),
    "turn-based strategy (tbs)": (16,),
    "tactical": (24,),
    "hack and slash/beat 'em up": (25,),
    "quiz/trivia": (26,),
    "pinball": (30,),
    "adventure": (31,),
    "indie": (32,),
    "arcade": (33,),
    "visual novel": (34,),
    "card & board game": (35,),
    "moba": (36,),
    "action": (5, 25, 31, 33),
    "roguelike": (12, 32),
    "massively multiplayer": (12, 36),
}


def _resolve_igdb_genre_ids(genres: List[str]) -> List[int]:
    resolved = {
        genre_id
        for genre in genres
        for genre_id in _IGDB_GENRE_IDS.get(genre.strip().casefold(), ())
    }
    return sorted(resolved)


def get_igdb_access_token() -> Optional[str]:
    """Obtém ou reutiliza o Token de Acesso OAuth2 da Twitch."""
    if not TWITCH_CLIENT_ID or not TWITCH_CLIENT_SECRET:
        return None

    current_time = time.time()
    # Reutiliza o token se ainda for válido (com margem de 60 segundos)
    if _token_cache["access_token"] and current_time < (float(_token_cache["expires_at"]) - 60):
        return str(_token_cache["access_token"])

    url = "https://id.twitch.tv/oauth2/token"
    params = {
        "client_id": TWITCH_CLIENT_ID,
        "client_secret": TWITCH_CLIENT_SECRET,
        "grant_type": "client_credentials",
    }

    try:
        response = request_sync("POST", url, params=params)
        response.raise_for_status()
        data = response.json()

        token = data.get("access_token")
        expires_in = data.get("expires_in", 3600)

        _token_cache["access_token"] = token
        _token_cache["expires_at"] = current_time + expires_in
        return token
    except Exception as e:
        logger.error(f"Erro ao obter token do IGDB/Twitch: {e}")
        return None


def _format_cover_url(url: Optional[str]) -> Optional[str]:
    """Formata a URL de imagem do IGDB para utilizar o protocolo HTTPS e alta resolução (720p)."""
    if not url:
        return None
    if url.startswith("//"):
        url = "https:" + url
    return url.replace("t_thumb", "t_cover_big")


def _is_nsfw_igdb(item: Dict) -> bool:
    """Verifica se o jogo contém temas sexuais/eróticos (NSFW)."""
    # IGDB themes: 42 = Erotic
    themes = item.get("themes") or []
    theme_ids = [t.get("id") if isinstance(t, dict) else t for t in themes]
    if 42 in theme_ids:
        return True
    return False


def search_games_on_igdb(
    query: str,
    limit: int = 15,
    offset: int = 0,
    db: Optional["Session"] = None,
) -> List[Dict]:
    """Busca jogos na API do IGDB pelo nome priorizando popularidade e relevância."""
    cache_key = build_cache_key(query.strip().lower(), limit, offset)
    cached = get_cached("igdb.search", cache_key, db=db)
    if cached is not None:
        return [{**item, "source": "igdb"} for item in cached]
    token = get_igdb_access_token()
    if not token or not TWITCH_CLIENT_ID:
        return []

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": f"Bearer {token}",
    }

    sanitized_query = query.replace('"', '\\"')
    fields = "fields name, cover.url, first_release_date, platforms.name, genres.name, themes; "

    # 1. Busca por substring no título ordenada por popularidade / total de avaliações
    # Filtra por game_type (jogos principais, remakes, remasters, expanded, ports ou nulo)
    body_popular = (
        f"{fields}"
        f'where name ~ *"{sanitized_query}"* & '
        f"(game_type = 0 | game_type = 8 | game_type = 9 | game_type = 10 | "
        f"game_type = 11 | game_type = null); "
        f"sort total_rating_count desc; "
        f"offset {offset}; "
        f"limit {limit};"
    )

    items = []
    try:
        response = request_sync("POST", url, headers=headers, content=body_popular)
        if response.status_code == 200:
            items = response.json()
    except Exception as e:
        logger.warning(f"Erro na busca por popularidade IGDB: {e}")

    # 2. Fallback / Complemento: Se a busca exata retornou menos que o limite (ex: siglas como SH1)
    if len(items) < limit:
        needed = limit - len(items)
        body_search = (
            f'search "{sanitized_query}"; '
            f"{fields}"
            f"where game_type = (0, 8, 9, 10, 11); "
            f"offset {offset}; "
            f"limit {needed * 2};"
        )
        try:
            response = request_sync("POST", url, headers=headers, content=body_search)
            if response.status_code == 200:
                seen = {i["id"] for i in items}
                for item in response.json():
                    if item["id"] not in seen:
                        items.append(item)
                        seen.add(item["id"])
                    if len(items) >= limit:
                        break
        except Exception as e:
            logger.warning(f"Erro na busca complementar IGDB: {e}")

    try:
        results = []
        for item in items:
            if _is_nsfw_igdb(item):
                continue

            release_date = item.get("first_release_date")
            release_year = None
            if release_date:
                from datetime import datetime, timezone

                release_year = datetime.fromtimestamp(release_date, tz=timezone.utc).year

            cover_raw = (
                item.get("cover", {}).get("url") if isinstance(item.get("cover"), dict) else None
            )

            platforms = []
            if isinstance(item.get("platforms"), list):
                platforms = [
                    p.get("name")
                    for p in item["platforms"]
                    if isinstance(p, dict) and p.get("name")
                ]

            genres = []
            if isinstance(item.get("genres"), list):
                genres = [
                    g.get("name") for g in item["genres"] if isinstance(g, dict) and g.get("name")
                ]

            results.append(
                {
                    "external_id": item["id"],
                    "title": item["name"],
                    "cover_url": _format_cover_url(cover_raw),
                    "release_year": release_year,
                    "platforms": platforms,
                    "genres": genres,
                    "source": "igdb",
                }
            )

        final_results = results[:limit]
        set_cached(
            "igdb.search",
            cache_key,
            final_results,
            ttl_seconds=3600 if final_results else 300,
            db=db,
        )
        return final_results
    except Exception as e:
        logger.error(f"Erro ao processar dados do IGDB: {e}")
        return []


def get_games_by_genres_igdb(genres: List[str], page_size: int = 15) -> List[Dict]:
    """Busca jogos no IGDB por gêneros."""
    cache_key = build_cache_key(sorted(genres), page_size)
    cached = get_cached("igdb.genres", cache_key)
    if cached is not None:
        return [{**item, "source": "igdb"} for item in cached]
    genre_ids = _resolve_igdb_genre_ids(genres)
    token = get_igdb_access_token()
    if not token or not TWITCH_CLIENT_ID or not genre_ids:
        return []

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": f"Bearer {token}",
    }

    genre_filter = ",".join(str(genre_id) for genre_id in genre_ids)
    candidate_limit = min(100, max(page_size * 3, page_size))
    body = (
        "fields name, cover.url, first_release_date, platforms.name, genres.name, "
        "rating, rating_count, total_rating, total_rating_count, themes; "
        f"where genres = ({genre_filter}) & total_rating != null & "
        "total_rating_count >= 5 & cover != null & themes != (42) & "
        "(game_type = 0 | game_type = 8 | game_type = 9 | game_type = 10 | "
        "game_type = 11 | game_type = null); "
        "sort total_rating_count desc; "
        f"limit {candidate_limit};"
    )

    try:
        response = request_sync("POST", url, headers=headers, content=body)
        response.raise_for_status()
        items = response.json()

        ranked_items = sorted(
            items,
            key=lambda item: (
                (
                    (float(item.get("total_rating") or item.get("rating") or 0) * count)
                    + (70.0 * 50.0)
                )
                / (count + 50.0)
                + min(5.0, math.log10(count + 1)),
                count,
            )
            if (count := float(item.get("total_rating_count") or item.get("rating_count") or 0))
            else (0.0, 0.0),
            reverse=True,
        )

        results = []
        for item in ranked_items:
            if _is_nsfw_igdb(item):
                continue
            release_date = item.get("first_release_date")
            release_year = None
            if release_date:
                from datetime import datetime, timezone

                release_year = datetime.fromtimestamp(release_date, tz=timezone.utc).year

            cover_raw = (
                item.get("cover", {}).get("url") if isinstance(item.get("cover"), dict) else None
            )

            platforms = []
            if isinstance(item.get("platforms"), list):
                platforms = [
                    p.get("name")
                    for p in item["platforms"]
                    if isinstance(p, dict) and p.get("name")
                ]

            item_genres = []
            if isinstance(item.get("genres"), list):
                item_genres = [
                    g.get("name") for g in item["genres"] if isinstance(g, dict) and g.get("name")
                ]

            results.append(
                {
                    "external_id": item["id"],
                    "title": item["name"],
                    "cover_url": _format_cover_url(cover_raw),
                    "release_year": release_year,
                    "platforms": platforms,
                    "genres": item_genres,
                    "source": "igdb",
                }
            )

        final_results = results[:page_size]
        set_cached(
            "igdb.genres",
            cache_key,
            final_results,
            ttl_seconds=6 * 3600 if final_results else 300,
        )
        return final_results
    except Exception as e:
        logger.error(f"Erro ao buscar por gêneros no IGDB: {e}")
        return []


def get_game_details_igdb(external_id: int) -> Dict:
    """Busca os detalhes expandidos de um jogo (sinopse, nota, vídeos, lojas) no IGDB."""
    cache_key = build_cache_key(external_id)
    cached = get_cached("igdb.details", cache_key)
    if cached is not None:
        return cached
    token = get_igdb_access_token()
    if not token or not TWITCH_CLIENT_ID:
        return {}

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": f"Bearer {token}",
    }

    body = (
        "fields name, summary, rating, genres.name, videos.video_id, "
        "websites.url, websites.category; "
        f"where id = {external_id};"
    )

    try:
        response = request_sync("POST", url, headers=headers, content=body)
        response.raise_for_status()
        items = response.json()

        if not items:
            return {}

        details = items[0]

        # Trailer URL via YouTube ID se disponível
        trailer_url = None
        videos = details.get("videos") or []
        if videos and isinstance(videos, list):
            first_video = videos[0]
            if isinstance(first_video, dict) and first_video.get("video_id"):
                trailer_url = f"https://www.youtube.com/watch?v={first_video['video_id']}"

        # Lojas (websites)
        stores = []
        websites = details.get("websites") or []
        if isinstance(websites, list):
            for w in websites:
                if isinstance(w, dict) and w.get("url"):
                    stores.append(
                        {"id": w.get("id", 0), "name": "Loja / Site Oficial", "url": w["url"]}
                    )

        genres = []
        if isinstance(details.get("genres"), list):
            genres = [
                g.get("name") for g in details["genres"] if isinstance(g, dict) and g.get("name")
            ]

        rating = details.get("rating")
        if rating:
            rating = round(rating / 20.0, 1)  # Converte de 0-100 para 0-5.0 estilo RAWG

        result = {
            "synopsis": details.get("summary"),
            "rating": rating,
            "trailer_url": trailer_url,
            "genres": genres,
            "stores": stores,
        }
        set_cached("igdb.details", cache_key, result, ttl_seconds=24 * 3600)
        return result
    except Exception as e:
        logger.error(f"Erro ao buscar detalhes no IGDB: {e}")
        return {}


def get_weekly_releases_igdb(db: Optional["Session"] = None) -> List[Dict]:
    """Busca os lançamentos dos últimos 7 dias no IGDB."""
    from datetime import datetime, timedelta, timezone

    cache_key = build_cache_key(datetime.now(timezone.utc).date().isoformat())
    cached = get_cached("igdb.weekly", cache_key, db=db)
    if cached is not None:
        return cached
    token = get_igdb_access_token()
    if not token or not TWITCH_CLIENT_ID:
        return []

    now = datetime.now(timezone.utc)
    start_ts = int((now - timedelta(days=7)).timestamp())
    end_ts = int(now.timestamp())

    url = "https://api.igdb.com/v4/games"
    headers = {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": f"Bearer {token}",
    }

    body = (
        f"fields name, cover.url, first_release_date, genres.name, themes; "
        f"where first_release_date >= {start_ts} & first_release_date <= {end_ts}; "
        f"sort first_release_date asc; "
        f"limit 20;"
    )

    try:
        response = request_sync("POST", url, headers=headers, content=body)
        response.raise_for_status()
        items = response.json()

        results = []
        for item in items:
            if _is_nsfw_igdb(item):
                continue
            rel_ts = item.get("first_release_date")
            rel_date_str = None
            if rel_ts:
                rel_date_str = datetime.fromtimestamp(rel_ts, tz=timezone.utc).strftime("%Y-%m-%d")

            cover_raw = (
                item.get("cover", {}).get("url") if isinstance(item.get("cover"), dict) else None
            )

            genres = []
            if isinstance(item.get("genres"), list):
                genres = [
                    g.get("name") for g in item["genres"] if isinstance(g, dict) and g.get("name")
                ]

            results.append(
                {
                    "title": item["name"],
                    "cover_url": _format_cover_url(cover_raw),
                    "release_date": rel_date_str,
                    "genres": genres,
                }
            )

        final_results = results[:10]
        set_cached("igdb.weekly", cache_key, final_results, ttl_seconds=6 * 3600, db=db)
        return final_results
    except Exception as e:
        logger.error(f"Erro ao buscar lançamentos semanais no IGDB: {e}")
        return []
