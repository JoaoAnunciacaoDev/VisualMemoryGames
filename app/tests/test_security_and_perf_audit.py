from unittest.mock import patch

from app.models.custom_lists import CustomList
from app.models.game import Game
from app.models.tierlist import TierCategory, TierItem, TierList
from app.models.user import User
from app.models.user_game import UserGame
from app.models.user_game_board import UserGameBoard


def test_tierlist_move_item_blocks_cross_user_and_cross_tierlist(
    client, auth_headers, second_user_headers, db_session
):
    tester = db_session.query(User).filter(User.username == "tester").one()
    invasor = db_session.query(User).filter(User.username == "invasor").one()

    g = Game(title="Elden Ring", platforms=["PC"])
    db_session.add(g)
    db_session.flush()

    tl_tester_1 = TierList(user_id=tester.id, title="TL 1", is_public=True)
    tl_tester_2 = TierList(user_id=tester.id, title="TL 2", is_public=True)
    tl_invasor = TierList(user_id=invasor.id, title="Invasor TL", is_public=True)
    db_session.add_all([tl_tester_1, tl_tester_2, tl_invasor])
    db_session.flush()

    cat_src = TierCategory(tierlist_id=tl_tester_1.id, name="S", color="#fff", order_index=0)
    cat_other_tl = TierCategory(tierlist_id=tl_tester_2.id, name="A", color="#fff", order_index=0)
    cat_invasor = TierCategory(tierlist_id=tl_invasor.id, name="S", color="#fff", order_index=0)
    db_session.add_all([cat_src, cat_other_tl, cat_invasor])
    db_session.flush()

    item = TierItem(category_id=cat_src.id, game_id=g.id, order_index=0)
    db_session.add(item)
    db_session.commit()

    # 1. Tentativa de mover item para categoria de outro usuário -> 403
    r_cross_user = client.put(
        f"/tierlists/category/{cat_src.id}/items/{item.id}/move",
        json={"target_category_id": str(cat_invasor.id)},
        headers=auth_headers,
    )
    assert r_cross_user.status_code == 403

    # 2. Tentativa de mover item para outra Tier List do mesmo usuário -> 400
    r_cross_tl = client.put(
        f"/tierlists/category/{cat_src.id}/items/{item.id}/move",
        json={"target_category_id": str(cat_other_tl.id)},
        headers=auth_headers,
    )
    assert r_cross_tl.status_code == 400

    db_session.refresh(item)
    assert str(item.category_id) == str(cat_src.id)


def test_tierlist_reorder_items_cannot_mutate_other_user_items(
    client, auth_headers, second_user_headers, db_session
):
    tester = db_session.query(User).filter(User.username == "tester").one()
    invasor = db_session.query(User).filter(User.username == "invasor").one()

    g = Game(title="Hades", platforms=["PC"])
    db_session.add(g)
    db_session.flush()

    tl_t = TierList(user_id=tester.id, title="Tester TL", is_public=True)
    tl_i = TierList(user_id=invasor.id, title="Invasor TL", is_public=True)
    db_session.add_all([tl_t, tl_i])
    db_session.flush()

    cat_t = TierCategory(tierlist_id=tl_t.id, name="S", color="#fff", order_index=0)
    cat_i = TierCategory(tierlist_id=tl_i.id, name="S", color="#fff", order_index=0)
    db_session.add_all([cat_t, cat_i])
    db_session.flush()

    item_i = TierItem(category_id=cat_i.id, game_id=g.id, order_index=5)
    db_session.add(item_i)
    db_session.commit()

    # Tester tenta reordenar sua própria categoria passando o item_id do invasor
    resp = client.put(
        f"/tierlists/category/{cat_t.id}/reorder",
        json={"item_ids": [str(item_i.id)]},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    db_session.refresh(item_i)
    assert item_i.order_index == 5


def test_admin_hard_delete_cleans_storage_and_overview_counts_all_games(
    client, auth_headers, second_user_headers, db_session
):
    admin = db_session.query(User).filter(User.username == "tester").one()
    admin.is_admin = True
    victim = db_session.query(User).filter(User.username == "invasor").one()

    manual_game = Game(
        title="Manual Indie",
        cover_url="/uploads/covers/manual-victim.webp",
        is_manual=True,
        created_by=str(victim.id),
        platforms=["PC"],
    )
    db_session.add(manual_game)
    db_session.flush()

    ug = UserGame(
        user_id=victim.id,
        game_id=manual_game.id,
        status="Jogando",
        custom_cover_url="/uploads/covers/custom-victim.webp",
    )
    db_session.add(ug)
    db_session.flush()

    board = UserGameBoard(
        user_game_id=ug.id,
        scene_json={"elements": []},
        images_metadata={"f1": {"url": "/uploads/boards/ug/img.webp", "size_bytes": 123}},
        images_total_bytes=123,
    )
    db_session.add(board)
    db_session.commit()

    overview = client.get(f"/admin/users/{victim.id}/overview", headers=auth_headers)
    assert overview.status_code == 200
    assert overview.json()["counts"]["games"] == 1
    assert "games" not in overview.json()

    with patch("app.services.library_service.delete_stored_file") as mock_del:
        del_resp = client.delete(f"/admin/users/{victim.id}", headers=auth_headers)
        assert del_resp.status_code == 204

    deleted_urls = {call.args[0] for call in mock_del.call_args_list}
    assert deleted_urls == {
        "/uploads/covers/custom-victim.webp",
        "/uploads/boards/ug/img.webp",
        "/uploads/covers/manual-victim.webp",
    }


def test_manual_game_rejects_invalid_json_with_400(client, auth_headers):
    resp = client.post(
        "/games/manual",
        data={"title": "Bad JSON Game", "platforms": "{invalid", "genres": "[]"},
        headers=auth_headers,
    )
    assert resp.status_code == 400


def test_removing_last_favorite_preserves_favorites_system_list(client, auth_headers, db_session):
    tester = db_session.query(User).filter(User.username == "tester").one()
    game = Game(title="Fav Game", platforms=["PC"])
    db_session.add(game)
    db_session.flush()
    ug = UserGame(user_id=tester.id, game_id=game.id, status="Jogando", favorite=True)
    fav_list = CustomList(
        user_id=tester.id, name="Favoritos", is_system=True, list_type="favorites"
    )
    fav_list.games.append(game)
    db_session.add_all([ug, fav_list])
    db_session.commit()

    resp = client.delete(f"/lists/{fav_list.id}/games/{game.id}", headers=auth_headers)
    assert resp.status_code == 204

    still_exists = db_session.query(CustomList).filter(CustomList.id == fav_list.id).first()
    assert still_exists is not None


def test_weekly_releases_prefers_igdb_with_rawg_fallback(client, auth_headers):
    igdb_sample = [
        {
            "title": "IGDB Release",
            "cover_url": "https://img/igdb.jpg",
            "release_date": "2026-12-28",
            "genres": ["RPG"],
        }
    ]
    rawg_sample = [
        {
            "title": "RAWG Release",
            "cover_url": "https://img/rawg.jpg",
            "release_date": "2026-12-28",
            "genres": ["Action"],
        }
    ]

    with (
        patch("app.services.social_service.get_weekly_releases_igdb", return_value=igdb_sample),
        patch("app.services.social_service.get_weekly_releases_rawg", return_value=rawg_sample),
    ):
        r1 = client.get("/social/releases/weekly", headers=auth_headers)
        assert r1.status_code == 200
        assert r1.json()[0]["title"] == "IGDB Release"

    with (
        patch("app.services.social_service.get_weekly_releases_igdb", return_value=[]),
        patch("app.services.social_service.get_weekly_releases_rawg", return_value=rawg_sample),
    ):
        r2 = client.get("/social/releases/weekly", headers=auth_headers)
        assert r2.status_code == 200
        assert r2.json()[0]["title"] == "RAWG Release"


def test_public_profile_dashboard_returns_common_games(
    client, auth_headers, second_user_headers, db_session
):
    tester = db_session.query(User).filter(User.username == "tester").one()
    other = db_session.query(User).filter(User.username == "invasor").one()
    other.is_public = True
    other.sessions_public = True
    other.achievements_public = False

    shared_game = Game(title="Chrono Trigger", platforms=["PC"])
    other_only = Game(title="Only Other Game", platforms=["PC"])
    db_session.add_all([shared_game, other_only])
    db_session.flush()

    db_session.add_all(
        [
            UserGame(
                user_id=tester.id,
                game_id=shared_game.id,
                status="Platinado",
                rating=10.0,
                hours_played=45.0,
            ),
            UserGame(
                user_id=other.id,
                game_id=shared_game.id,
                status="Jogando",
                rating=9.0,
                hours_played=12.0,
            ),
            UserGame(
                user_id=other.id,
                game_id=other_only.id,
                status="Na biblioteca",
                hours_played=0.0,
            ),
        ]
    )
    db_session.commit()

    resp = client.get(f"/users/{other.username}/dashboard", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["common_games_count"] == 1
    assert len(data["common_games"]) == 1
    common = data["common_games"][0]
    assert common["title"] == "Chrono Trigger"
    assert common["target_status"] == "Jogando"
    assert common["my_status"] == "Platinado"
    assert data["sessions_public"] is True
    assert data["achievements_public"] is False

    own_resp = client.get("/users/me/dashboard", headers=auth_headers)
    assert own_resp.status_code == 200
    assert own_resp.json()["common_games_count"] == 0
    assert own_resp.json()["common_games"] == []
