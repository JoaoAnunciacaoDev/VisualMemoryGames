from unittest.mock import patch

from app.models.game import Game
from app.models.user import User
from app.models.user_game import UserGame
from app.services.igdb_service import get_game_details_igdb, get_games_by_genres_igdb


class _IgdbResponse:
    def __init__(self, payload):
        self._payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self._payload


def test_igdb_genre_recommendations_use_numeric_genre_filters():
    payload = [
        {
            "id": 7001,
            "name": "Strong RPG",
            "cover": {"url": "//images.igdb.com/t_thumb/cover.jpg"},
            "genres": [{"name": "Role-playing (RPG)"}],
            "platforms": [{"name": "PC"}],
            "total_rating": 90,
            "total_rating_count": 100,
        }
    ]
    with (
        patch("app.services.igdb_service.get_cached", return_value=None),
        patch("app.services.igdb_service.set_cached"),
        patch("app.services.igdb_service.get_igdb_access_token", return_value="token"),
        patch("app.services.igdb_service.TWITCH_CLIENT_ID", "client"),
        patch(
            "app.services.igdb_service.request_sync",
            return_value=_IgdbResponse(payload),
        ) as request,
    ):
        games = get_games_by_genres_igdb(["RPG", "Action"], page_size=10)

    query = request.call_args.kwargs["content"]
    assert "genres = (5,12,25,31,33)" in query
    assert "genres.name" not in query.split("where", 1)[1]
    assert games[0]["source"] == "igdb"


def test_get_game_details_igdb_extracts_youtube_trailer_igdb_url_and_real_stores():
    payload = [
        {
            "id": 14593,
            "name": "Hollow Knight",
            "url": "https://www.igdb.com/games/hollow-knight",
            "summary": "Explore Hallownest.",
            "total_rating": 92.4,
            "genres": [{"name": "Adventure"}, {"name": "Indie"}],
            "videos": [
                {"video_id": "devlog123", "name": "Developer Diary"},
                {"video_id": "UAO2urG23S4", "name": "Release Trailer"},
            ],
            "websites": [
                {"id": 1, "url": "https://twitter.com/teamcherrygames", "category": 5},
                {"id": 2, "url": "https://store.steampowered.com/app/367520", "category": 13},
                {"id": 3, "url": "https://www.gog.com/game/hollow_knight", "category": 17},
                {"id": 4, "url": "https://www.reddit.com/r/HollowKnight", "category": 14},
                {"id": 5, "url": "https://www.hollowknight.com/", "category": 1},
            ],
        }
    ]
    with (
        patch("app.services.igdb_service.get_cached", return_value=None),
        patch("app.services.igdb_service.set_cached"),
        patch("app.services.igdb_service.get_igdb_access_token", return_value="token"),
        patch("app.services.igdb_service.TWITCH_CLIENT_ID", "client"),
        patch("app.services.igdb_service.request_sync", return_value=_IgdbResponse(payload)),
    ):
        details = get_game_details_igdb(14593)

    assert details["igdb_url"] == "https://www.igdb.com/games/hollow-knight"
    assert details["trailer_youtube_id"] == "UAO2urG23S4"
    assert details["trailer_url"] == "https://www.youtube.com/watch?v=UAO2urG23S4"
    assert details["rating"] == 9.2
    assert [store["name"] for store in details["stores"]] == ["Steam", "GOG", "Site Oficial"]


def test_recommendations_use_igdb_similar_games_without_writing_games_table(
    client, db_session, auth_headers
):
    user = db_session.query(User).filter(User.username == "tester").first()
    g_witcher = Game(
        external_id=101,
        title="Witcher 3",
        genres=["RPG", "Action"],
        platforms=["PC"],
    )
    g_hades = Game(
        external_id=102,
        title="Hades",
        genres=["Action", "Roguelike"],
        platforms=["PC"],
    )
    db_session.add_all([g_witcher, g_hades])
    db_session.commit()

    db_session.add_all(
        [
            UserGame(
                user_id=user.id,
                game_id=g_witcher.id,
                favorite=True,
                status="Zerado",
                rating=10.0,
            ),
            UserGame(
                user_id=user.id,
                game_id=g_hades.id,
                favorite=False,
                status="Jogando",
            ),
        ]
    )
    db_session.commit()

    games_count_before = db_session.query(Game).count()

    mock_pools = {
        "favorites": [
            {
                "external_id": 5001,
                "title": "Hades",  # já possuído pelo título -> deve ser excluído
                "cover_url": "https://images.igdb.com/hades.jpg",
                "igdb_url": "https://www.igdb.com/games/hades",
                "release_year": 2020,
                "platforms": ["PC"],
                "genres": ["Action"],
                "rating": 9.3,
                "source": "igdb",
            },
            {
                "external_id": 5002,
                "title": "Divinity: Original Sin 2",
                "cover_url": "https://images.igdb.com/dos2.jpg",
                "igdb_url": "https://www.igdb.com/games/divinity-original-sin-2",
                "release_year": 2017,
                "platforms": ["PC"],
                "genres": ["RPG"],
                "rating": 9.1,
                "source": "igdb",
            },
        ],
        "playing": [
            {
                "external_id": 5003,
                "title": "Dead Cells",
                "cover_url": "https://images.igdb.com/deadcells.jpg",
                "igdb_url": "https://www.igdb.com/games/dead-cells",
                "release_year": 2018,
                "platforms": ["PC"],
                "genres": ["Action", "Indie"],
                "rating": 8.9,
                "source": "igdb",
            },
        ],
        "genres": [
            {
                "external_id": 5004,
                "title": "Baldur's Gate 3",
                "cover_url": "https://images.igdb.com/bg3.jpg",
                "igdb_url": "https://www.igdb.com/games/baldurs-gate-3",
                "release_year": 2023,
                "platforms": ["PC"],
                "genres": ["RPG"],
                "rating": 9.6,
                "source": "igdb",
            },
        ],
    }

    with (
        patch(
            "app.services.recommendation_service.resolve_igdb_similar_game_ids",
            return_value={"favorites": [5001, 5002], "playing": [5003]},
        ),
        patch(
            "app.services.recommendation_service.fetch_igdb_recommendation_pools",
            return_value=mock_pools,
        ),
    ):
        response = client.get("/users/me/recommendations", headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert len(data) == 3

    # Verifica jogos-âncora distintos e exclusão de jogos já possuídos por título
    all_titles = [g["title"] for cat in data for g in cat["games"]]
    assert "Hades" not in all_titles
    assert "Divinity: Original Sin 2" in all_titles
    assert "Dead Cells" in all_titles
    assert "Baldur's Gate 3" in all_titles
    assert all(g["source"] == "igdb" for cat in data for g in cat["games"])
    assert all(g["igdb_url"] for cat in data for g in cat["games"])

    # Garante que GET /recommendations NÃO grava jogos na tabela games
    assert db_session.query(Game).count() == games_count_before


def test_recommendations_fallback_to_local_when_igdb_unavailable(
    client, db_session, auth_headers
):
    user = db_session.query(User).filter(User.username == "tester").first()
    g_ref = Game(external_id=101, title="Witcher 3", genres=["RPG"], platforms=["PC"])
    g_local = Game(external_id=103, title="Cyberpunk 2077", genres=["RPG"], platforms=["PC"])
    db_session.add_all([g_ref, g_local])
    db_session.commit()
    db_session.add(
        UserGame(user_id=user.id, game_id=g_ref.id, favorite=True, status="Zerado", rating=9.5)
    )
    db_session.commit()

    with (
        patch(
            "app.services.recommendation_service.resolve_igdb_similar_game_ids",
            return_value={},
        ),
        patch(
            "app.services.recommendation_service.fetch_igdb_recommendation_pools",
            return_value={},
        ),
    ):
        response = client.get("/users/me/recommendations", headers=auth_headers)

    assert response.status_code == 200
    data = response.json()
    assert len(data) >= 1
    assert any(g["title"] == "Cyberpunk 2077" for cat in data for g in cat["games"])
