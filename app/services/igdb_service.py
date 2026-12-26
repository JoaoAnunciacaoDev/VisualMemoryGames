import logging
import math
import os
import time
from typing import TYPE_CHECKING, Dict, List, Optional
from urllib.parse import urlsplit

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


_STORE_DOMAIN_RULES: tuple[tuple[str, str], ...] = (
    ("store.steampowered.com", "Steam"),
    ("steampowered.com", "Steam"),
    ("gog.com", "GOG"),
    ("store.epicgames.com", "Epic Games"),
    ("epicgames.com", "Epic Games"),
    ("store.playstation.com", "PlayStation Store"),
    ("playstation.com", "PlayStation"),
    ("xbox.com", "Xbox"),
    ("nintendo.com", "Nintendo eShop"),
    ("itch.io", "Itch.io"),
    ("apps.apple.com", "App Store"),
    ("play.google.com", "Google Play"),
)

_IGNORED_DOMAINS: tuple[str, ...] = (
    "twitter.com",
    "x.com",
    "facebook.com",
    "instagram.com",
    "reddit.com",
    "twitch.tv",
    "youtube.com",
    "youtu.be",
    "discord.gg",
    "discord.com",
    "wikipedia.org",
    "fandom.com",
    "wikia.com",
    "tiktok.com",
    "bsky.app",
)

_STORE_CATEGORY_LABELS: Dict[int, str] = {
    1: "Site Oficial",
    10: "App Store",
    11: "App Store",
    12: "Google Play",
    13: "Steam",
    15: "Itch.io",
    16: "Epic Games",
    17: "GOG",
}


def _classify_igdb_website(url: str, category: Optional[int]) -> Optional[str]:
    """Classifica um website do IGDB em loja real ou Site Oficial, ignorando redes sociais."""
    host = urlsplit(url).netloc.lower()
    if any(ignored in host for ignored in _IGNORED_DOMAINS):
        return None
    for domain, label in _STORE_DOMAIN_RULES:
        if domain in host:
            return label
    if category in _STORE_CATEGORY_LABELS:
        return _STORE_CATEGORY_LABELS[category]
    return None


def _pick_best_youtube_video_id(videos: object) -> Optional[str]:
    if not isinstance(videos, list):
        return None
    fallback_id: Optional[str] = None
    for video in videos:
        if not isinstance(video, dict):
            continue
        video_id = video.get("video_id")
        if not isinstance(video_id, str) or not video_id.strip():
            continue
        clean_id = video_id.strip()
        if fallback_id is None:
            fallback_id = clean_id
        name = str(video.get("name") or "").casefold()
        if "trailer" in name:
            return clean_id
    return fallback_id


def _bayesian_rank_key(item: Dict) -> tuple[float, float]:
    count = float(item.get("total_rating_count") or item.get("rating_count") or 0)
    if not count:
        return (0.0, 0.0)
    score = float(item.get("total_rating") or item.get("rating") or 0)
    weighted = ((score * count) + (70.0 * 50.0)) / (count + 50.0) + min(5.0, math.log10(count + 1))
    return (weighted, count)


def _format_igdb_game_item(item: Dict) -> Dict:
    from datetime import datetime, timezone

    release_date = item.get("first_release_date")
    release_year = (
        datetime.fromtimestamp(release_date, tz=timezone.utc).year if release_date else None
    )
    cover_raw = item.get("cover", {}).get("url") if isinstance(item.get("cover"), dict) else None
    platforms = (
        [p.get("name") for p in item["platforms"] if isinstance(p, dict) and p.get("name")]
        if isinstance(item.get("platforms"), list)
        else []
    )
    genres = (
        [g.get("name") for g in item["genres"] if isinstance(g, dict) and g.get("name")]
        if isinstance(item.get("genres"), list)
        else []
    )
    raw_rating = item.get("total_rating") or item.get("rating")
    rating = round(float(raw_rating) / 10.0, 1) if raw_rating else None
    return {
        "external_id": item["id"],
        "title": item["name"],
        "cover_url": _format_cover_url(cover_raw),
        "igdb_url": item.get("url"),
        "release_year": release_year,
        "platforms": platforms,
        "genres": genres,
        "rating": rating,
        "source": "igdb",
    }


def fetch_igdb_multiquery(queries: List[str]) -> Dict[str, List[Dict]]:
    """Executa múltiplas consultas IGDB em uma única requisição HTTP (/v4/multiquery)."""
    if not queries:
        return {}
    token = get_igdb_access_token()
    if not token or not TWITCH_CLIENT_ID:
        return {}

    url = "https://api.igdb.com/v4/multiquery"
    headers = {
        "Client-ID": TWITCH_CLIENT_ID,
        "Authorization": f"Bearer {token}",
    }
    body = "\n".join(queries)
    try:
        response = request_sync("POST", url, headers=headers, content=body)
        response.raise_for_status()
        payload = response.json()
        if not isinstance(payload, list):
            return {}
        return {
            str(entry["name"]): list(entry.get("result") or [])
            for entry in payload
            if isinstance(entry, dict) and "name" in entry
        }
    except Exception as e:
        logger.error(f"Erro no multiquery do IGDB: {e}")
        return {}


def resolve_igdb_similar_game_ids(
    anchors: List[Dict],
    db: Optional["Session"] = None,
) -> Dict[str, List[int]]:
    """Resolve os IDs de similar_games no IGDB para vários jogos-âncora em 1 chamada."""
    resolved: Dict[str, List[int]] = {}
    pending_queries: List[str] = []
    pending_meta: Dict[str, tuple[str, str]] = {}

    for anchor in anchors:
        cat_id = str(anchor["cat_id"])
        igdb_id = anchor.get("igdb_id")
        title = str(anchor.get("title") or "").strip()
        cache_key = build_cache_key("similar-v1", igdb_id or title.casefold())
        cached = get_cached("igdb.similar_ids", cache_key, db=db)
        if cached is not None:
            resolved[cat_id] = [int(x) for x in cached]
            continue

        query_name = f"sim_{cat_id}"
        if igdb_id:
            pending_queries.append(
                f'query games "{query_name}" {{ '
                f"fields similar_games; where id = {int(igdb_id)}; limit 1; }};"
            )
            pending_meta[query_name] = (cat_id, cache_key)
        elif title:
            sanitized = title.replace('"', '\\"')
            pending_queries.append(
                f'query games "{query_name}" {{ '
                f'fields name, similar_games; '
                f'where name ~ "{sanitized}" & similar_games != null; '
                f"sort total_rating_count desc; limit 1; }};"
            )
            pending_meta[query_name] = (cat_id, cache_key)

    if pending_queries:
        results = fetch_igdb_multiquery(pending_queries)
        for query_name, (cat_id, cache_key) in pending_meta.items():
            items = results.get(query_name) or []
            raw_ids = items[0].get("similar_games") if items else []
            similar_ids = [int(x) for x in (raw_ids or []) if isinstance(x, int)][:25]
            resolved[cat_id] = similar_ids
            set_cached(
                "igdb.similar_ids",
                cache_key,
                similar_ids,
                ttl_seconds=7 * 24 * 3600 if similar_ids else 6 * 3600,
                db=db,
            )

    return resolved


def fetch_igdb_recommendation_pools(
    similar_ids_by_cat: Dict[str, List[int]],
    favorite_genres: List[str],
    *,
    page_size: int = 20,
    db: Optional["Session"] = None,
) -> Dict[str, List[Dict]]:
    """Busca todos os candidatos de recomendação (similares + gêneros) em 1 multiquery."""
    fields = (
        "fields name, url, cover.url, first_release_date, platforms.name, genres.name, "
        "rating, rating_count, total_rating, total_rating_count, themes;"
    )
    queries: List[str] = []
    pools: Dict[str, List[Dict]] = {}

    for cat_id, ids in similar_ids_by_cat.items():
        if not ids:
            continue
        id_list = ",".join(str(i) for i in ids[:25])
        queries.append(
            f'query games "pool_{cat_id}" {{ '
            f"{fields} "
            f"where id = ({id_list}) & cover != null & themes != (42); "
            f"limit 25; }};"
        )

    genre_ids = _resolve_igdb_genre_ids(favorite_genres)
    if genre_ids:
        genre_cache_key = build_cache_key("genres-pool-v2", sorted(genre_ids), page_size)
        cached_genres = get_cached("igdb.genres", genre_cache_key, db=db)
        if cached_genres is not None:
            pools["genres"] = [{**item, "source": "igdb"} for item in cached_genres]
        else:
            genre_filter = ",".join(str(g) for g in genre_ids)
            candidate_limit = min(80, max(page_size * 3, 30))
            queries.append(
                f'query games "pool_genres" {{ '
                f"{fields} "
                f"where genres = ({genre_filter}) & total_rating != null & "
                f"total_rating_count >= 10 & cover != null & themes != (42) & "
                f"(game_type = 0 | game_type = 8 | game_type = 9 | game_type = 10 | "
                f"game_type = 11 | game_type = null); "
                f"sort total_rating_count desc; "
                f"limit {candidate_limit}; }};"
            )

    if not queries:
        return pools

    raw_results = fetch_igdb_multiquery(queries)
    for query_name, items in raw_results.items():
        if not query_name.startswith("pool_"):
            continue
        cat_id = query_name.removeprefix("pool_")
        ranked = sorted(
            [item for item in items if not _is_nsfw_igdb(item)],
            key=_bayesian_rank_key,
            reverse=True,
        )
        formatted = [_format_igdb_game_item(item) for item in ranked[:page_size]]
        pools[cat_id] = formatted
        if cat_id == "genres" and genre_ids:
            genre_cache_key = build_cache_key("genres-pool-v2", sorted(genre_ids), page_size)
            set_cached(
                "igdb.genres",
                genre_cache_key,
                formatted,
                ttl_seconds=6 * 3600 if formatted else 300,
                db=db,
            )

    return pools


def get_game_details_igdb(external_id: int, db: Optional["Session"] = None) -> Dict:
    """Busca detalhes expandidos (sinopse, nota 0-10, trailer YouTube, lojas) no IGDB."""
    cache_key = build_cache_key("details-v2", external_id)
    cached = get_cached("igdb.details", cache_key, db=db)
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
        "fields name, url, summary, total_rating, rating, genres.name, "
        "videos.video_id, videos.name, websites.id, websites.url, websites.category; "
        f"where id = {external_id};"
    )

    try:
        response = request_sync("POST", url, headers=headers, content=body)
        response.raise_for_status()
        items = response.json()

        if not items:
            return {}

        details = items[0]

        youtube_id = _pick_best_youtube_video_id(details.get("videos"))
        trailer_url = f"https://www.youtube.com/watch?v={youtube_id}" if youtube_id else None

        # Filtra apenas lojas reais e Site Oficial, evitando duplicar a mesma loja
        stores = []
        seen_store_names: set[str] = set()
        websites = details.get("websites") or []
        if isinstance(websites, list):
            for w in websites:
                if not isinstance(w, dict) or not w.get("url"):
                    continue
                site_url = str(w["url"]).strip()
                label = _classify_igdb_website(site_url, w.get("category"))
                if not label or label in seen_store_names:
                    continue
                seen_store_names.add(label)
                stores.append({"id": w.get("id", len(stores) + 1), "name": label, "url": site_url})

        genres = []
        if isinstance(details.get("genres"), list):
            genres = [
                g.get("name") for g in details["genres"] if isinstance(g, dict) and g.get("name")
            ]

        raw_rating = details.get("total_rating") or details.get("rating")
        rating = round(float(raw_rating) / 10.0, 1) if raw_rating else None

        result = {
            "synopsis": details.get("summary"),
            "rating": rating,
            "igdb_url": details.get("url"),
            "trailer_youtube_id": youtube_id,
            "trailer_url": trailer_url,
            "genres": genres,
            "stores": stores,
        }
        set_cached("igdb.details", cache_key, result, ttl_seconds=24 * 3600, db=db)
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
