import io

from PIL import Image

MOCK_GAME = {
    "external_id": 77777,
    "title": "Outer Wilds",
    "cover_url": "https://example.com/outer_wilds.jpg",
    "release_year": 2019,
    "platforms": ["PC"],
    "genres": ["Adventure", "Puzzle"],
}


def _make_png_bytes(width: int = 32, height: int = 32, color=(20, 120, 220)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color=color).save(buf, format="PNG")
    return buf.getvalue()


def _create_user_game(client, auth_headers) -> str:
    resp = client.post("/user-games/from-catalog", json=MOCK_GAME, headers=auth_headers)
    assert resp.status_code == 201
    return resp.json()["id"]


def test_board_crud_and_privacy(client, auth_headers, second_user_headers):
    ug_id = _create_user_game(client, auth_headers)

    # 1. GET inicial retorna cena vazia (version 0)
    initial = client.get(f"/user-games/{ug_id}/board", headers=auth_headers)
    assert initial.status_code == 200
    data = initial.json()
    assert data["game_title"] == "Outer Wilds"
    assert data["version"] == 0
    assert data["scene_json"]["elements"] == []

    # 2. Outro usuário não pode acessar
    forbidden = client.get(f"/user-games/{ug_id}/board", headers=second_user_headers)
    assert forbidden.status_code in (403, 404)

    # 3. PUT salva a cena vetorial
    scene = {
        "elements": [{"id": "rect-1", "type": "rectangle", "x": 10, "y": 20}],
        "appState": {"viewBackgroundColor": "#161822"},
    }
    saved = client.put(
        f"/user-games/{ug_id}/board",
        json={"scene_json": scene},
        headers=auth_headers,
    )
    assert saved.status_code == 200
    assert saved.json()["version"] == 1
    assert saved.json()["scene_json"]["elements"][0]["id"] == "rect-1"

    # 4. Bloqueia base64 embutido no JSON
    bad_scene = {
        "elements": [],
        "files": {"f1": {"dataURL": "data:image/png;base64,AAAA"}},
    }
    rejected = client.put(
        f"/user-games/{ug_id}/board",
        json={"scene_json": bad_scene},
        headers=auth_headers,
    )
    assert rejected.status_code == 400


def test_board_image_quota_and_orphan_cleanup(client, auth_headers, monkeypatch, tmp_path):
    monkeypatch.setattr("app.services.storage.UPLOADS_ROOT", tmp_path)
    monkeypatch.setattr("app.services.storage.UPLOAD_DIR", tmp_path / "covers")

    ug_id = _create_user_game(client, auth_headers)
    img_bytes = _make_png_bytes(40, 40)

    # 1. Upload da primeira imagem
    up1 = client.post(
        f"/user-games/{ug_id}/board/images",
        data={"file_id": "img-1"},
        files={"image_file": ("clue.png", img_bytes, "image/png")},
        headers=auth_headers,
    )
    assert up1.status_code == 201
    up1_data = up1.json()
    assert up1_data["file_id"] == "img-1"
    assert up1_data["size_bytes"] == len(img_bytes)
    assert up1_data["images_total_bytes"] == len(img_bytes)

    # 2. Força uma cota apertada via env para validar erro 413
    monkeypatch.setenv("BOARD_MAX_IMAGES_TOTAL_BYTES", str(len(img_bytes) + 10))
    # O mínimo da função é 256 KB; então geramos uma imagem maior que a cota restante
    monkeypatch.setattr("app.routers.boards._max_images_total_bytes", lambda: len(img_bytes) + 5)

    up2 = client.post(
        f"/user-games/{ug_id}/board/images",
        data={"file_id": "img-2"},
        files={"image_file": ("clue2.png", img_bytes, "image/png")},
        headers=auth_headers,
    )
    assert up2.status_code == 413

    # 3. Salvar cena SEM referência a img-1 limpa o arquivo e libera a cota para 0
    saved = client.put(
        f"/user-games/{ug_id}/board",
        json={"scene_json": {"elements": [], "appState": {}}},
        headers=auth_headers,
    )
    assert saved.status_code == 200
    assert saved.json()["images_total_bytes"] == 0
    assert saved.json()["images_metadata"] == {}
