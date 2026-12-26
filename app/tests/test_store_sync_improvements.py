from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from app.models.custom_lists import CustomList, custom_list_games
from app.models.game import Game
from app.models.game_provider_id import GameProviderId
from app.models.gog_account import GogAccount
from app.models.itch_account import ItchAccount
from app.models.sync_job import SyncJob
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_board import UserGameBoard
from app.routers.steam import fetch_game_genres_in_background
from app.services.gog import GogService
from app.services.itch import ItchService
from app.services.job_service import CATALOG_METADATA_ENRICH, STEAM_METADATA_ENRICH
from app.services.metadata_enrichment import enrich_catalog_games_in_background
from app.services.secret_storage import encrypt_secret


@patch("app.routers.steam.steam_service.is_game_platinized")
@patch("app.routers.steam.steam_service.get_recently_played_games")
@patch("app.routers.steam.steam_service.get_owned_games")
@patch("app.routers.steam.steam_service.get_player_summary")
def test_steam_sync_skips_platinum_check_for_unchanged_games(
    mock_summary, mock_games, mock_recent, mock_plat, client, auth_headers, db_session
):
    mock_summary.return_value = {
        "steam_id": "765611980843858",
        "persona_name": "Gamer123",
        "avatar_url": "http://avatar.url",
    }
    mock_recent.return_value = []
    mock_plat.return_value = None
    mock_games.return_value = [
        {"appid": 100, "name": "Unchanged Game", "playtime_forever": 600},  # 10h (unchanged)
        {"appid": 200, "name": "Progressed Game", "playtime_forever": 900},  # 15h (was 10h)
    ]

    user = db_session.query(User).filter(User.username == "tester").one()
    g1 = Game(title="Unchanged Game", steam_appid=100, platforms=["PC"], genres=["Action"])
    g2 = Game(title="Progressed Game", steam_appid=200, platforms=["PC"], genres=["RPG"])
    db_session.add_all([g1, g2])
    db_session.flush()
    db_session.add_all(
        [
            UserGame(
                user_id=user.id,
                game_id=g1.id,
                status="Jogando",
                hours_played=10.0,
                store="STEAM",
            ),
            UserGame(
                user_id=user.id,
                game_id=g2.id,
                status="Jogando",
                hours_played=10.0,
                store="STEAM",
            ),
        ]
    )
    db_session.commit()

    with patch("app.routers.steam.sync_single_account", return_value=(0, 0, [])):
        client.post(
            "/users/me/steam/accounts",
            json={"profile_url": "765611980843858"},
            headers=auth_headers,
        )

    resp = client.post("/users/me/steam/sync", headers=auth_headers)
    assert resp.status_code == 200
    checked_appids = [call.args[1] for call in mock_plat.call_args_list]
    assert checked_appids == [200]


@patch("app.routers.steam.steam_service.get_player_summary")
def test_steam_connect_enqueues_metadata_job(mock_summary, client, auth_headers, db_session):
    mock_summary.return_value = {
        "steam_id": "765611980843859",
        "persona_name": "EnrichUser",
        "avatar_url": "http://avatar.url",
    }
    with patch("app.routers.steam.sync_single_account", return_value=(1, 0, [400])):
        resp = client.post(
            "/users/me/steam/accounts",
            json={"profile_url": "765611980843859"},
            headers=auth_headers,
        )
        assert resp.status_code == 200

    job = db_session.query(SyncJob).filter(SyncJob.job_type == STEAM_METADATA_ENRICH).first()
    assert job is not None
    assert job.payload["appids"] == [400]


@pytest.mark.anyio
async def test_steam_enrichment_tolerates_delisted_app(client, db_session):
    g1 = Game(title="Valid Steam Game", steam_appid=1001, platforms=["PC"], genres=[])
    g2 = Game(title="Delisted Steam Game", steam_appid=1002, platforms=["PC"], genres=[])
    db_session.add_all([g1, g2])
    db_session.commit()

    async def fake_details(appid, client=None):
        if appid == 1001:
            return {"genres": ["Indie"], "release_year": 2022}
        return None

    with (
        patch("app.routers.steam.steam_service.get_game_details", side_effect=fake_details),
        patch("app.routers.steam.asyncio.sleep", new=AsyncMock()),
    ):
        result = await fetch_game_genres_in_background([1001, 1002], "u1")

    assert result["updated_count"] == 1
    assert result["not_found_count"] == 1
    db_session.expire_all()
    assert db_session.query(Game).filter(Game.steam_appid == 1001).one().genres == ["Indie"]


@pytest.mark.anyio
async def test_itch_get_owned_keys_paginates():
    service = ItchService()

    page1 = MagicMock(
        status_code=200,
        json=lambda: {
            "per_page": 2,
            "owned_keys": [
                {"id": 1, "game": {"id": 11, "title": "Game 1"}},
                {"id": 2, "game": {"id": 12, "title": "Game 2"}},
            ],
        },
    )
    page2 = MagicMock(
        status_code=200,
        json=lambda: {
            "per_page": 2,
            "owned_keys": [
                {"id": 3, "game": {"id": 13, "title": "Game 3"}},
            ],
        },
    )

    with patch(
        "app.services.itch.request_async",
        new=AsyncMock(side_effect=[page1, page2]),
    ) as mock_req:
        items = await service.get_owned_keys("secret-token")

    assert len(items) == 3
    assert mock_req.call_count == 2
    # Garante que o token nunca foi colocado na URL
    for call in mock_req.call_args_list:
        assert "secret-token" not in call.args[1]


@patch("app.routers.itch.itch_service.get_my_games", new_callable=AsyncMock, return_value=[])
@patch("app.routers.itch.itch_service.get_owned_keys", new_callable=AsyncMock)
def test_itch_sync_counter_and_disconnect_cleanup(
    mock_owned, mock_my, client, auth_headers, db_session
):
    user = db_session.query(User).filter(User.username == "tester").one()
    account = ItchAccount(
        user_id=user.id,
        itch_id="999",
        username="itch_tester",
        access_token=encrypt_secret("tok-123"),
    )
    db_session.add(account)
    db_session.commit()

    mock_owned.return_value = [
        {"id": 1, "game": {"id": 501, "title": "Itch Gem", "cover_url": "https://img/itch.png"}}
    ]

    # 1o sync: cria 1 jogo novo + enfileira enriquecimento
    r1 = client.post("/users/me/itch/sync", headers=auth_headers)
    assert r1.status_code == 200
    assert r1.json() == {"new_games_count": 1, "updated_games_count": 0}
    assert (
        db_session.query(SyncJob).filter(SyncJob.job_type == CATALOG_METADATA_ENRICH).count() == 1
    )

    # 2o sync sem mudanças: updated_games_count deve ser 0
    r2 = client.post("/users/me/itch/sync", headers=auth_headers)
    assert r2.status_code == 200
    assert r2.json() == {"new_games_count": 0, "updated_games_count": 0}

    # Adiciona custom_cover, board com imagem e lista customizada para testar limpeza
    ug = (
        db_session.query(UserGame)
        .filter(UserGame.user_id == user.id, UserGame.store == "ITCH")
        .one()
    )
    ug.custom_cover_url = "/uploads/covers/custom-itch.webp"
    board = UserGameBoard(
        user_game_id=ug.id,
        scene_json={"elements": []},
        images_metadata={"f1": {"url": "/uploads/boards/g1/img.webp", "size_bytes": 100}},
        images_total_bytes=100,
    )
    cl = CustomList(user_id=user.id, name="Itch List")
    cl.games.append(ug.game)
    db_session.add_all([board, cl])
    db_session.commit()

    with patch("app.services.library_service.delete_stored_file") as mock_del_file:
        del_resp = client.delete(
            f"/users/me/itch/accounts/{account.id}?delete_games=true",
            headers=auth_headers,
        )
        assert del_resp.status_code == 200

    deleted_urls = {call.args[0] for call in mock_del_file.call_args_list}
    assert deleted_urls == {
        "/uploads/covers/custom-itch.webp",
        "/uploads/boards/g1/img.webp",
    }
    assert db_session.query(UserGame).filter(UserGame.user_id == user.id).count() == 0
    assert (
        db_session.query(custom_list_games)
        .filter(custom_list_games.c.custom_list_id == cl.id)
        .count()
        == 0
    )


@pytest.mark.anyio
async def test_gog_service_raises_502_on_upstream_error():
    service = GogService()
    err_resp = MagicMock(status_code=503)
    with patch("app.services.gog.request_async", new=AsyncMock(return_value=err_resp)):
        with pytest.raises(HTTPException) as exc_info:
            await service.get_public_games("someuser")
    assert exc_info.value.status_code == 502


@patch("app.routers.gog.gog_service.get_public_games", new_callable=AsyncMock)
def test_gog_multi_account_disconnect_preserves_other_account_games(
    mock_games, client, auth_headers, db_session
):
    user = db_session.query(User).filter(User.username == "tester").one()
    acc1 = GogAccount(user_id=user.id, username="gog_one")
    acc2 = GogAccount(user_id=user.id, username="gog_two")
    g1 = Game(title="Game From One", platforms=["PC"])
    g2 = Game(title="Game From Two", platforms=["PC"])
    db_session.add_all([acc1, acc2, g1, g2])
    db_session.flush()
    db_session.add_all(
        [
            UserGame(user_id=user.id, game_id=g1.id, store="GOG", status="Na biblioteca"),
            UserGame(user_id=user.id, game_id=g2.id, store="GOG", status="Na biblioteca"),
        ]
    )
    db_session.commit()

    mock_games.return_value = [{"title": "Game From One"}]

    resp = client.delete(
        f"/users/me/gog/accounts/{acc1.id}?delete_games=true",
        headers=auth_headers,
    )
    assert resp.status_code == 200
    remaining = db_session.query(UserGame).filter(UserGame.user_id == user.id).all()
    assert [ug.game.title for ug in remaining] == ["Game From Two"]


@pytest.mark.anyio
async def test_unified_igdb_enrichment_validates_title_and_attaches_provider(client, db_session):
    g_good = Game(title="Hades", cover_url=None, genres=[], platforms=["PC"], release_year=None)
    g_bad = Game(title="XYZ Obscure Indie 999", cover_url=None, genres=[], platforms=["PC"])
    db_session.add_all([g_good, g_bad])
    db_session.commit()

    def fake_search(title: str, limit: int = 5):
        if title == "Hades":
            return [
                {
                    "external_id": 113112,
                    "title": "Hades",
                    "cover_url": "https://images.igdb.com/hades.jpg",
                    "release_year": 2020,
                    "genres": ["Role-playing (RPG)", "Indie"],
                    "platforms": ["PC"],
                }
            ]
        # Candidato completamente diferente — deve ser rejeitado
        return [
            {
                "external_id": 777,
                "title": "Grand Theft Auto V",
                "cover_url": "https://images.igdb.com/gtav.jpg",
                "release_year": 2013,
                "genres": ["Action"],
                "platforms": ["PC"],
            }
        ]

    with patch("app.services.metadata_enrichment.asyncio.sleep", new=AsyncMock()):
        res = await enrich_catalog_games_in_background(
            [str(g_good.id), str(g_bad.id)],
            search_fn=fake_search,
        )

    assert res == {"updated_count": 1, "not_found_count": 1, "error_count": 0}
    db_session.expire_all()
    updated_good = db_session.query(Game).filter(Game.id == g_good.id).one()
    updated_bad = db_session.query(Game).filter(Game.id == g_bad.id).one()
    assert updated_good.cover_url == "https://images.igdb.com/hades.jpg"
    assert updated_good.release_year == 2020
    assert updated_bad.cover_url is None

    link = (
        db_session.query(GameProviderId)
        .filter(GameProviderId.game_id == g_good.id, GameProviderId.provider == "igdb")
        .first()
    )
    assert link is not None
    assert link.external_id == "113112"
