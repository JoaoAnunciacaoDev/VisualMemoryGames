import logging
import os
import re
from datetime import date, datetime, timezone

import httpx
from fastapi import HTTPException

from app.services.external_cache import build_cache_key, get_cached, set_cached
from app.services.http_client import get_async_client, request_async

logger = logging.getLogger("visualmemory.steam")

STEAM_API_URL = "http://api.steampowered.com"


class SteamService:
    def __init__(self):
        self.api_key = os.getenv("STEAM_API_KEY")

    def _check_api_key(self):
        if not self.api_key:
            raise HTTPException(
                status_code=500,
                detail="STEAM_API_KEY não configurada no servidor. Adicione ao arquivo .env.",
            )

    async def resolve_vanity_url(self, vanity_url: str) -> str | None:
        """Resolve um vanityurl da Steam (nome customizado no link de perfil) para SteamID64."""
        self._check_api_key()
        try:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/ISteamUser/ResolveVanityURL/v0001/",
                params={"key": self.api_key, "vanityurl": vanity_url},
            )
            response.raise_for_status()
            data = response.json().get("response", {})
            if data.get("success") == 1:
                return data.get("steamid")
            return None
        except Exception as e:
            logger.warning("Erro ao resolver vanity URL: %s", e)
            return None

    async def get_player_summary(self, steam_id: str) -> dict:
        """Busca o nome e o avatar da conta Steam."""
        self._check_api_key()
        try:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/ISteamUser/GetPlayerSummaries/v0002/",
                params={"key": self.api_key, "steamids": steam_id},
            )
            response.raise_for_status()
            players = response.json().get("response", {}).get("players", [])
            if players:
                player = players[0]
                return {
                    "steam_id": steam_id,
                    "persona_name": player.get("personaname"),
                    "avatar_url": player.get("avatarfull"),
                }
            raise HTTPException(
                status_code=404, detail="Nenhum perfil encontrado para este SteamID."
            )
        except httpx.HTTPStatusError as e:
            raise HTTPException(
                status_code=e.response.status_code,
                detail="A API da Steam não conseguiu processar a solicitação.",
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Erro interno de integração com a Steam.")

    async def get_owned_games(self, steam_id: str) -> list[dict]:
        """Busca todos os jogos da conta Steam."""
        self._check_api_key()
        try:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/IPlayerService/GetOwnedGames/v0001/",
                params={
                    "key": self.api_key,
                    "steamid": steam_id,
                    "include_appinfo": "true",
                    "include_played_free_games": "true",
                },
            )
            response.raise_for_status()
            data = response.json().get("response", {})
            return data.get("games", [])
        except httpx.HTTPStatusError as e:
            raise HTTPException(
                status_code=e.response.status_code,
                detail="A API da Steam não conseguiu listar os jogos.",
            )
        except Exception:
            raise HTTPException(status_code=500, detail="Erro interno ao buscar jogos da Steam.")

    async def get_recently_played_games(self, steam_id: str) -> list[dict]:
        """Busca os jogos jogados recentemente (últimas 2 semanas)."""
        self._check_api_key()
        try:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/IPlayerService/GetRecentlyPlayedGames/v0001/",
                params={"key": self.api_key, "steamid": steam_id},
            )
            response.raise_for_status()
            data = response.json().get("response", {})
            return data.get("games", [])
        except Exception:
            return []

    async def is_game_platinized(
        self, steam_id: str, appid: int, client: httpx.AsyncClient = None
    ) -> date | None:
        """Verifica se o jogador completou 100% das conquistas do jogo (Platinou).
        Retorna a data da última conquista (platina) ou None se não platinado.
        """
        self._check_api_key()

        async def fetch(c: httpx.AsyncClient) -> date | None:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/ISteamUserStats/GetPlayerAchievements/v0001/",
                client=c,
                params={
                    "key": self.api_key,
                    "steamid": steam_id,
                    "appid": appid,
                },
                timeout=3.0,
            )
            if response.status_code != 200:
                return None
            data = response.json().get("playerstats", {})
            if not data.get("success"):
                return None
            achievements = data.get("achievements", [])
            if not achievements:
                return None

            is_plat = all(ach.get("achieved") == 1 for ach in achievements)
            if not is_plat:
                return None

            # Pega o timestamp da última conquista obtida
            unlock_times = [ach.get("unlocktime", 0) for ach in achievements]
            max_unlock = max(unlock_times) if unlock_times else 0
            if max_unlock > 0:
                return datetime.fromtimestamp(max_unlock).date()
            return datetime.now(timezone.utc).date()

        if client is not None:
            try:
                return await fetch(client)
            except Exception:
                return None
        else:
            try:
                return await fetch(get_async_client())
            except Exception:
                return None

    async def get_game_details(self, appid: int, client: httpx.AsyncClient = None) -> dict:
        """Busca gêneros e ano de lançamento do jogo direto da loja da Steam."""
        url = "https://store.steampowered.com/api/appdetails"
        params = {"appids": appid, "l": "english"}

        async def fetch(c: httpx.AsyncClient) -> dict:
            response = await request_async("GET", url, client=c, params=params, timeout=5.0)
            if response.status_code != 200:
                return {}
            data = response.json()
            app_data = data.get(str(appid), {})
            if not app_data.get("success"):
                return {}

            info = app_data.get("data", {})
            genres_list = info.get("genres", [])
            genres = [g.get("description") for g in genres_list if g.get("description")]

            release_year = None
            release_info = info.get("release_date", {})
            date_str = release_info.get("date")
            if date_str:
                match = re.search(r"\b(19\d\d|20\d\d)\b", date_str)
                if match:
                    release_year = int(match.group(1))

            return {"genres": genres, "release_year": release_year}

        try:
            if client is not None:
                return await fetch(client)
            else:
                return await fetch(get_async_client())
        except Exception as e:
            logger.warning("Erro ao buscar detalhes da loja Steam para appid %s: %s", appid, e)
            return {}

    async def search_steam_appid(self, title: str, db=None) -> int | None:
        """Busca o Steam AppID mais provável pelo título do jogo (com cache de 7 dias)."""
        clean_title = title.strip()
        if not clean_title:
            return None

        cache_key = build_cache_key("steam-appid-v1", clean_title.casefold())
        cached = get_cached("steam.appid_search", cache_key, db=db)
        if cached is not None:
            return int(cached) if cached else None

        url = "https://store.steampowered.com/api/storesearch/"
        try:
            response = await request_async(
                "GET",
                url,
                params={"term": clean_title, "l": "brazilian", "cc": "BR"},
                timeout=6.0,
            )
            if response.status_code != 200:
                return None
            items = response.json().get("items") or []
            if not items:
                set_cached("steam.appid_search", cache_key, 0, ttl_seconds=24 * 3600, db=db)
                return None

            target_lower = clean_title.casefold()
            exact = next(
                (
                    item
                    for item in items
                    if str(item.get("name", "")).strip().casefold() == target_lower
                ),
                None,
            )
            chosen = exact or items[0]
            appid = int(chosen["id"]) if chosen and chosen.get("id") else None
            set_cached(
                "steam.appid_search",
                cache_key,
                appid or 0,
                ttl_seconds=7 * 24 * 3600,
                db=db,
            )
            return appid
        except Exception as e:
            logger.warning("Erro ao buscar AppID na Steam para '%s': %s", clean_title, e)
            return None

    async def get_game_achievement_schema(
        self, appid: int, lang: str = "brazilian", db=None
    ) -> list[dict]:
        """Busca a lista completa de conquistas de um jogo na Steam (PT-BR com fallback EN)."""
        self._check_api_key()
        cache_key = build_cache_key("steam-ach-schema-v1", appid, lang)
        cached = get_cached("steam.ach_schema", cache_key, db=db)
        if cached is not None:
            return list(cached)

        async def _fetch_lang(language: str) -> list[dict]:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/ISteamUserStats/GetSchemaForGame/v2/",
                params={"key": self.api_key, "appid": appid, "l": language},
                timeout=8.0,
            )
            if response.status_code != 200:
                return []
            game_data = response.json().get("game") or {}
            stats = game_data.get("availableGameStats") or {}
            raw = stats.get("achievements") or []
            return [
                {
                    "external_key": str(item["name"]),
                    "name": str(item.get("displayName") or item["name"]).strip(),
                    "description": (str(item.get("description") or "").strip() or None),
                    "icon_url": item.get("icon") or item.get("icongray") or None,
                }
                for item in raw
                if isinstance(item, dict) and item.get("name")
            ]

        try:
            achievements = await _fetch_lang(lang)
            if not achievements and lang != "english":
                achievements = await _fetch_lang("english")
            set_cached(
                "steam.ach_schema",
                cache_key,
                achievements,
                ttl_seconds=7 * 24 * 3600 if achievements else 3600,
                db=db,
            )
            return achievements
        except Exception as e:
            logger.warning("Erro ao buscar schema de conquistas Steam (appid=%s): %s", appid, e)
            return []

    async def get_player_achievements_map(
        self, steam_id: str, appid: int
    ) -> dict[str, tuple[bool, datetime | None]]:
        """Retorna mapa {apiname: (is_unlocked, unlocked_at)} de um jogador na Steam."""
        self._check_api_key()
        try:
            response = await request_async(
                "GET",
                f"{STEAM_API_URL}/ISteamUserStats/GetPlayerAchievements/v0001/",
                params={"key": self.api_key, "steamid": steam_id, "appid": appid},
                timeout=6.0,
            )
            if response.status_code != 200:
                return {}
            data = response.json().get("playerstats") or {}
            if not data.get("success"):
                return {}
            result: dict[str, tuple[bool, datetime | None]] = {}
            for item in data.get("achievements") or []:
                apiname = item.get("apiname")
                if not apiname:
                    continue
                unlocked = item.get("achieved") == 1
                unlock_ts = item.get("unlocktime") or 0
                unlocked_at = (
                    datetime.fromtimestamp(unlock_ts, tz=timezone.utc).replace(tzinfo=None)
                    if unlocked and unlock_ts > 0
                    else None
                )
                result[str(apiname)] = (unlocked, unlocked_at)
            return result
        except Exception as e:
            logger.warning("Erro ao buscar conquistas do jogador Steam (appid=%s): %s", appid, e)
            return {}
