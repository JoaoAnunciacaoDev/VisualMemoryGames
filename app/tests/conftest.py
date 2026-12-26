import os

os.environ["SECRET_KEY"] = "test-secret-key-with-exactly-32-bytes-long"
os.environ["ENVIRONMENT"] = "testing"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models.user import User
from app.security import create_access_token

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    app.state.limiter.reset()

    import app.routers.epic as epic_router
    import app.routers.gog as gog_router
    import app.routers.steam as steam_router
    import app.services.external_cache as external_cache
    import app.services.metadata_enrichment as metadata_enrichment

    orig_steam = steam_router.db_session_maker
    orig_gog = gog_router.db_session_maker
    orig_epic = epic_router.db_session_maker
    orig_cache = external_cache.db_session_maker
    orig_enrich = metadata_enrichment.db_session_maker

    steam_router.db_session_maker = TestingSessionLocal
    gog_router.db_session_maker = TestingSessionLocal
    epic_router.db_session_maker = TestingSessionLocal
    external_cache.db_session_maker = TestingSessionLocal
    metadata_enrichment.db_session_maker = TestingSessionLocal

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()
    steam_router.db_session_maker = orig_steam
    gog_router.db_session_maker = orig_gog
    epic_router.db_session_maker = orig_epic
    external_cache.db_session_maker = orig_cache
    metadata_enrichment.db_session_maker = orig_enrich


@pytest.fixture
def auth_headers(client, db_session):
    """Cria um usuário padrão e retorna os headers com o Token JWT."""
    client.post(
        "/users/register/initiate",
        json={
            "username": "tester",
            "email": "tester@visualmemory.com",
            "password": "SenhaSegura_123!",
        },
    )
    client.post(
        "/users/",
        json={
            "username": "tester",
            "email": "tester@visualmemory.com",
            "password": "SenhaSegura_123!",
            "code": "123456",
        },
    )

    user = db_session.query(User).filter(User.username == "tester").one()
    token = create_access_token({"sub": user.id, "ver": user.token_version})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def second_user_headers(client, db_session):
    """Cria um segundo usuário para testar regras de segurança/permissão."""
    client.post(
        "/users/register/initiate",
        json={
            "username": "invasor",
            "email": "invasor@visualmemory.com",
            "password": "SenhaSegura_123!",
        },
    )
    client.post(
        "/users/",
        json={
            "username": "invasor",
            "email": "invasor@visualmemory.com",
            "password": "SenhaSegura_123!",
            "code": "123456",
        },
    )

    user = db_session.query(User).filter(User.username == "invasor").one()
    token = create_access_token({"sub": user.id, "ver": user.token_version})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def created_game(client, auth_headers):
    """Cria um jogo no catálogo (manual) e retorna os dados."""
    response = client.post(
        "/games/manual",
        data={"title": "Test Game", "platforms": "[]", "genres": "[]"},
        headers=auth_headers,
    )
    assert response.status_code == 201
    return response.json()


@pytest.fixture
def user_game(client, auth_headers):
    """Cria um jogo manual e adiciona-o à biblioteca do utilizador."""
    game_resp = client.post(
        "/games/manual",
        data={"title": "Test Game", "platforms": "[]", "genres": "[]"},
        headers=auth_headers,
    )
    game_id = game_resp.json()["id"]

    ug_resp = client.post("/user-games/", json={"game_id": game_id}, headers=auth_headers)
    return ug_resp.json()
