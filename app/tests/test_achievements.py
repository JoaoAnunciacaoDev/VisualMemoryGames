from datetime import datetime
from unittest.mock import AsyncMock, patch

MOCK_GAME = {
    "external_id": 88888,
    "title": "Elden Ring",
    "cover_url": "https://example.com/elden_ring.jpg",
    "release_year": 2022,
    "platforms": ["PC"],
    "genres": ["RPG"],
}


def _create_user_game(client, auth_headers) -> str:
    resp = client.post("/user-games/from-catalog", json=MOCK_GAME, headers=auth_headers)
    assert resp.status_code == 201
    return resp.json()["id"]


def test_achievements_manual_crud_bulk_and_privacy(client, auth_headers, second_user_headers):
    ug_id = _create_user_game(client, auth_headers)

    # 1. Criar conquista manual
    created = client.post(
        f"/user-games/{ug_id}/achievements",
        json={
            "name": "Elden Lord",
            "description": "Alcance o final Elden Lord.",
            "content_scope": "base",
            "play_mode": "singleplayer",
        },
        headers=auth_headers,
    )
    assert created.status_code == 201
    ach_id = created.json()["id"]
    assert created.json()["is_unlocked"] is False

    # 2. Criar em lote (incluindo DLC e Co-op)
    bulk = client.post(
        f"/user-games/{ug_id}/achievements/bulk",
        json={
            "items": [
                {
                    "name": "Messmer",
                    "description": "Derrote Messmer.",
                    "content_scope": "dlc",
                    "dlc_name": "Shadow of the Erdtree",
                    "play_mode": "coop",
                }
            ]
        },
        headers=auth_headers,
    )
    assert bulk.status_code == 201
    assert len(bulk.json()) == 1

    # 3. Outro usuário não pode acessar
    forbidden = client.get(f"/user-games/{ug_id}/achievements", headers=second_user_headers)
    assert forbidden.status_code in (403, 404)

    # 4. Marcar como desbloqueada e verificar resumo
    toggled = client.put(
        f"/user-games/{ug_id}/achievements/{ach_id}",
        json={"is_unlocked": True, "play_mode": "multiplayer"},
        headers=auth_headers,
    )
    assert toggled.status_code == 200
    assert toggled.json()["is_unlocked"] is True
    assert toggled.json()["unlocked_at"] is not None
    assert toggled.json()["play_mode"] == "multiplayer"

    listed = client.get(f"/user-games/{ug_id}/achievements", headers=auth_headers)
    assert listed.status_code == 200
    summary = listed.json()["summary"]
    assert summary["total"] == 2
    assert summary["unlocked"] == 1
    assert summary["base_total"] == 1
    assert summary["base_unlocked"] == 1
    assert summary["dlc_total"] == 1
    assert summary["dlc_unlocked"] == 0

    # 5. Deletar conquista
    deleted = client.delete(f"/user-games/{ug_id}/achievements/{ach_id}", headers=auth_headers)
    assert deleted.status_code == 204


def test_sync_steam_achievements_is_idempotent_and_preserves_user_tags(client, auth_headers):
    ug_id = _create_user_game(client, auth_headers)

    schema = [
        {
            "external_key": "ACH_01",
            "name": "Primeira Chama",
            "description": "Acenda a primeira graça.",
            "icon_url": "https://cdn.steam/ach1.jpg",
        },
        {
            "external_key": "ACH_02",
            "name": "Chefe da DLC",
            "description": "Derrote o chefe secreto.",
            "icon_url": "https://cdn.steam/ach2.jpg",
        },
    ]

    with (
        patch(
            "app.routers.achievements.steam_service.search_steam_appid",
            new=AsyncMock(return_value=1245620),
        ),
        patch(
            "app.routers.achievements.steam_service.get_game_achievement_schema",
            new=AsyncMock(return_value=schema),
        ),
        patch(
            "app.routers.achievements.steam_service.get_player_achievements_map",
            new=AsyncMock(return_value={"ACH_01": (True, datetime(2026, 12, 20, 18, 0))}),
        ),
    ):
        sync1 = client.post(
            f"/user-games/{ug_id}/achievements/sync-steam",
            json={},
            headers=auth_headers,
        )
        assert sync1.status_code == 200
        assert sync1.json()["added_count"] == 2
        assert sync1.json()["steam_appid"] == 1245620

        # Usuário classifica ACH_02 como DLC + Co-op
        items = client.get(f"/user-games/{ug_id}/achievements", headers=auth_headers).json()[
            "items"
        ]
        ach2 = next(i for i in items if i["external_key"] == "ACH_02")
        client.put(
            f"/user-games/{ug_id}/achievements/{ach2['id']}",
            json={"content_scope": "dlc", "dlc_name": "Expansão", "play_mode": "coop"},
            headers=auth_headers,
        )

        # Segunda sincronização não duplica e preserva as tags do usuário
        sync2 = client.post(
            f"/user-games/{ug_id}/achievements/sync-steam",
            json={"steam_appid": 1245620},
            headers=auth_headers,
        )
        assert sync2.status_code == 200
        assert sync2.json()["added_count"] == 0

        items_after = client.get(f"/user-games/{ug_id}/achievements", headers=auth_headers).json()[
            "items"
        ]
        assert len(items_after) == 2
        ach2_after = next(i for i in items_after if i["external_key"] == "ACH_02")
        assert ach2_after["content_scope"] == "dlc"
        assert ach2_after["dlc_name"] == "Expansão"
        assert ach2_after["play_mode"] == "coop"
