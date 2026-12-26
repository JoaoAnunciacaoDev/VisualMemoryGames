from fastapi import HTTPException, status

from app.services.http_client import request_async

ITCH_API_URL = "https://api.itch.io"
ITCH_LEGACY_API_URL = "https://itch.io/api/1/key"
MAX_OWNED_KEYS_PAGES = 50


class ItchService:
    async def _get_with_fallback(
        self, path: str, legacy_path: str, access_token: str, params: dict | None = None
    ):
        """Envia o token apenas via header Authorization, sem expô-lo na URL."""
        headers = {"Authorization": f"Bearer {access_token}"}
        response = await request_async(
            "GET",
            f"{ITCH_API_URL}{path}",
            headers=headers,
            params=params,
        )
        if response.status_code != 200:
            response = await request_async(
                "GET",
                f"{ITCH_LEGACY_API_URL}{legacy_path}",
                headers=headers,
                params=params,
            )
        return response

    async def get_profile(self, access_token: str) -> dict:
        """Busca os dados do perfil do usuário na itch.io usando o token de acesso."""
        response = await self._get_with_fallback("/profile", "/me", access_token)
        if response.status_code != 200:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token da itch.io inválido ou expirado.",
            )

        data = response.json()
        return data.get("user", {})

    async def get_owned_keys(self, access_token: str) -> list:
        """Busca todas as páginas de jogos que o usuário possui na itch.io."""
        all_keys: list = []
        seen_ids: set[str] = set()

        for page in range(1, MAX_OWNED_KEYS_PAGES + 1):
            response = await self._get_with_fallback(
                "/profile/owned-keys",
                "/my-owned-keys",
                access_token,
                params={"page": page},
            )
            if response.status_code != 200:
                if page == 1:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Falha ao buscar a biblioteca na itch.io.",
                    )
                break

            data = response.json()
            page_items = data.get("owned_keys") or []
            if not page_items:
                break

            new_on_page = 0
            for item in page_items:
                item_id = str(
                    item.get("id")
                    or item.get("game_id")
                    or item.get("game", {}).get("id")
                    or ""
                )
                if item_id and item_id in seen_ids:
                    continue
                if item_id:
                    seen_ids.add(item_id)
                all_keys.append(item)
                new_on_page += 1

            per_page = int(data.get("per_page") or 50)
            if new_on_page == 0 or len(page_items) < per_page:
                break

        return all_keys

    async def get_my_games(self, access_token: str) -> list:
        """Busca os jogos que o usuário desenvolveu na itch.io."""
        response = await self._get_with_fallback("/profile/games", "/my-games", access_token)
        if response.status_code != 200:
            return []

        data = response.json()
        return data.get("games", [])
