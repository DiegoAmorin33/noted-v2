"""Tests de seguridad de la API (OWASP Top 10).

Comprueban que no se filtran datos personales, que las notas anónimas no
revelan a su autor, que se validan los tamaños y que los errores no muestran
detalles internos.
"""
from flask_jwt_extended import create_access_token

from api.models import db, Notes, Tags, User, UserNoteFavorites, Votes
from api.routes import MAX_LEN, bcrypt


def make_note(user, anonymous=False, title="Hola"):
    tag = Tags.query.filter_by(name="Deportes").first()
    if tag is None:
        tag = Tags(name="Deportes", color_hex="#1ea546")
        db.session.add(tag)
    note = Notes(title=title, content="Contenido", user_id=user.id,
                 is_anonymous=anonymous)
    note.tags.append(tag)
    db.session.add(note)
    db.session.commit()
    return note


def other_user():
    u = User(email="bea@example.com", username="bea", password_hash="x",
             is_active=True, first_name="Bea", last_name="Test")
    db.session.add(u)
    db.session.commit()
    return u


# ---------- A01: control de acceso / datos expuestos ----------

def test_users_list_is_gone(client, user):
    # Antes devolvía el email de todos los usuarios a cualquiera.
    response = client.get("/api/users")
    assert response.status_code in (404, 405)
    assert b"ana@example.com" not in response.data


def test_notes_list_never_contains_emails_or_user_ids(client, user):
    note = make_note(user)
    voter = other_user()
    db.session.add(Votes(user_id=voter.id, note_id=note.note_id, vote_type=1))
    db.session.add(UserNoteFavorites(user_id=voter.id, note_id=note.note_id))
    db.session.commit()

    data = client.get("/api/notes").get_json()

    item = data[0]
    assert "user_id" not in item
    assert "votes" not in item and "favorited_by" not in item
    assert item["positive_votes"] == 1
    assert b"@example.com" not in client.get("/api/notes").data


def test_anonymous_note_hides_author_in_list_and_detail(client, user):
    note = make_note(user, anonymous=True)

    listed = client.get("/api/notes").get_json()[0]
    detail = client.get(f"/api/notes/{note.note_id}").get_json()

    for payload in (listed, detail):
        assert payload["user_info"] is None
        assert "user_id" not in payload
    assert b"ana" not in client.get(f"/api/notes/{note.note_id}").data


def test_is_owner_only_true_for_the_author(client, user, auth_headers):
    note = make_note(user, anonymous=True)
    stranger = other_user()
    stranger_headers = {
        "Authorization": f"Bearer {create_access_token(identity=str(stranger.id))}"}

    url = f"/api/notes/{note.note_id}"
    assert client.get(url, headers=auth_headers).get_json()["is_owner"] is True
    assert client.get(url, headers=stranger_headers).get_json()["is_owner"] is False
    assert client.get(url).get_json()["is_owner"] is False
    # Un token roto no debe dar error: se trata como visitante.
    broken = {"Authorization": "Bearer no-es-un-token"}
    assert client.get(url, headers=broken).get_json()["is_owner"] is False


# ---------- Validación de entrada ----------

def test_note_too_long_is_rejected(client, user, auth_headers):
    make_note(user)  # crea la etiqueta
    body = {"title": "x" * (MAX_LEN["title"] + 1), "content": "ok",
            "tags": ["Deportes"]}
    response = client.post("/api/notes", json=body, headers=auth_headers)
    assert response.status_code == 400

    body = {"title": "ok", "content": "x" * (MAX_LEN["content"] + 1),
            "tags": ["Deportes"]}
    response = client.post("/api/notes", json=body, headers=auth_headers)
    assert response.status_code == 400


def test_note_with_wrong_types_is_rejected(client, user, auth_headers):
    make_note(user)
    for body in (
        {"title": 123, "content": "ok", "tags": ["Deportes"]},
        {"title": "ok", "content": "ok", "tags": ["Deportes"], "is_anonymous": "si"},
        {"title": "ok", "content": "ok", "tags": [1]},
        {"title": "   ", "content": "ok", "tags": ["Deportes"]},
    ):
        response = client.post("/api/notes", json=body, headers=auth_headers)
        assert response.status_code == 400, body


def test_valid_note_is_created(client, user, auth_headers):
    make_note(user)
    body = {"title": "  Mi nota  ", "content": "Hola", "tags": ["Deportes"]}
    response = client.post("/api/notes", json=body, headers=auth_headers)
    assert response.status_code == 201
    assert response.get_json()["title"] == "Mi nota"


def test_comment_too_long_is_rejected(client, user, auth_headers):
    note = make_note(user)
    response = client.post(f"/api/notes/{note.note_id}/comments",
                           json={"content": "x" * (MAX_LEN["comment"] + 1)},
                           headers=auth_headers)
    assert response.status_code == 400


def test_comment_on_missing_note_is_404(client, user, auth_headers):
    response = client.post("/api/notes/999/comments",
                           json={"content": "hola"}, headers=auth_headers)
    assert response.status_code == 404


class FakeTurnstile:
    """Sustituye a la API de Cloudflare en los tests (sin red)."""

    def __init__(self, success):
        self.success = success
        self.calls = []

    def __call__(self, url, data, timeout):
        self.calls.append(data)
        outer = self

        class Response:
            @staticmethod
            def json():
                return {"success": outer.success}

        return Response()


def captcha(monkeypatch, success=True):
    from api import routes
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "secreto-de-prueba")
    fake = FakeTurnstile(success)
    monkeypatch.setattr(routes.requests, "post", fake)
    return fake


SIGNUP = {"email": "c@example.com", "password": "12345678", "first_name": "C",
          "last_name": "D", "username": "carla", "captcha_token": "token"}


def test_register_needs_captcha(client, app, monkeypatch):
    captcha(monkeypatch)
    body = {k: v for k, v in SIGNUP.items() if k != "captcha_token"}
    assert client.post("/api/user", json=body).status_code == 400
    assert User.query.filter_by(username="carla").first() is None


def test_register_rejects_failed_captcha(client, app, monkeypatch):
    fake = captcha(monkeypatch, success=False)
    assert client.post("/api/user", json=SIGNUP).status_code == 400
    assert fake.calls[0]["secret"] == "secreto-de-prueba"
    assert User.query.filter_by(username="carla").first() is None


def test_register_works_with_valid_captcha(client, app, monkeypatch):
    captcha(monkeypatch)
    assert client.post("/api/user", json=SIGNUP).status_code == 201


def test_register_blocked_in_production_without_captcha_key(client, app, monkeypatch):
    monkeypatch.delenv("TURNSTILE_SECRET_KEY", raising=False)
    monkeypatch.setenv("FLASK_DEBUG", "0")
    assert client.post("/api/user", json=SIGNUP).status_code == 503


def test_register_validates_lengths(client, app, monkeypatch):
    captcha(monkeypatch)
    body = {"email": "c@example.com", "password": "12345678", "captcha_token": "t",
            "first_name": "C", "last_name": "D", "username": "u" * 51}
    assert client.post("/api/user", json=body).status_code == 400
    body["username"] = "carla"
    body["password"] = "p" * (MAX_LEN["password"] + 1)
    assert client.post("/api/user", json=body).status_code == 400


# ---------- Login ----------

def test_login_is_case_insensitive_and_generic(client, app):
    u = User(email="Mixto@Example.com", username="mixto",
             password_hash=bcrypt.generate_password_hash("secreto123").decode(),
             is_active=True, first_name="M", last_name="X")
    db.session.add(u)
    db.session.commit()

    ok = client.post("/api/token", json={"email": "mixto@example.com",
                                         "password": "secreto123"})
    assert ok.status_code == 200

    wrong_pass = client.post("/api/token", json={"email": "mixto@example.com",
                                                 "password": "otra"})
    no_user = client.post("/api/token", json={"email": "nadie@example.com",
                                              "password": "otra"})
    # Mismo mensaje: no se puede saber si un email está registrado.
    assert wrong_pass.status_code == no_user.status_code == 401
    assert wrong_pass.get_json() == no_user.get_json()


def test_login_with_google_account_without_password_is_401(client, app):
    u = User(email="g@example.com", username="g", password_hash="",
             is_active=True, first_name="G", last_name="G")
    db.session.add(u)
    db.session.commit()
    response = client.post("/api/token", json={"email": "g@example.com",
                                               "password": "loquesea"})
    assert response.status_code == 401


# ---------- A10: errores sin detalles internos ----------

def test_server_errors_do_not_leak_details(client, user, monkeypatch):
    from api import routes

    # Simulamos que la base de datos falla al listar notas.
    class Broken:
        @staticmethod
        def all():
            raise RuntimeError("detalle secreto de la base de datos")

    monkeypatch.setattr(routes.Notes, "query", Broken, raising=False)
    response = client.get("/api/notes")
    assert response.status_code == 500
    assert b"secreto" not in response.data


# ---------- Perfil: "Mis notas" ----------

def test_profile_notes_only_mine_newest_first_with_card_fields(client, user, auth_headers):
    first = make_note(user, title="Primera")
    second = make_note(user, anonymous=True, title="Segunda")
    make_note(other_user(), title="Ajena")
    # Forzamos el orden por fecha (en SQLite pueden caer en el mismo instante).
    from datetime import datetime, timedelta
    first.created_at = datetime(2026, 1, 1)
    second.created_at = first.created_at + timedelta(hours=1)
    db.session.commit()

    data = client.get("/api/profile/notes", headers=auth_headers).get_json()

    assert [n["title"] for n in data] == ["Segunda", "Primera"]
    assert data[0]["is_anonymous"] is True and data[0]["user_info"] is None
    assert data[1]["tags"][0]["color_hex"] == "#1ea546"
    assert {"positive_votes", "negative_votes", "comments_count"} <= set(data[1])
    assert client.get("/api/profile/notes").status_code == 401


# ---------- Votos ----------

def test_same_vote_twice_removes_it(client, user, auth_headers):
    note = make_note(user)
    body = {"note_id": note.note_id, "vote_type": 1}

    assert client.post("/api/vote", json=body, headers=auth_headers).status_code == 201
    second = client.post("/api/vote", json=body, headers=auth_headers)

    assert second.status_code == 200 and second.get_json()["action"] == "removed"
    assert Votes.query.filter_by(note_id=note.note_id).count() == 0


def test_lists_include_my_vote_only_with_token(client, user, auth_headers):
    voted = make_note(user, title="Votada")
    make_note(user, title="Sin voto")
    db.session.add(Votes(user_id=user.id, note_id=voted.note_id, vote_type=-1))
    db.session.add(UserNoteFavorites(user_id=user.id, note_id=voted.note_id))
    db.session.commit()

    feed = {n["title"]: n for n in client.get("/api/notes", headers=auth_headers).get_json()}
    assert feed["Votada"]["my_vote"] == -1 and feed["Sin voto"]["my_vote"] == 0
    assert "my_vote" not in client.get("/api/notes").get_json()[0]

    mine = {n["title"]: n["my_vote"] for n in client.get("/api/profile/notes", headers=auth_headers).get_json()}
    assert mine == {"Votada": -1, "Sin voto": 0}
    favs = client.get("/api/favorites", headers=auth_headers).get_json()
    assert [f["my_vote"] for f in favs] == [-1]


# ---------- Notas duplicadas y borrar ----------

def test_same_note_twice_in_a_row_is_rejected(client, user, auth_headers):
    make_note(user)  # crea la etiqueta Deportes
    body = {"title": "Doble", "content": "Clic", "tags": ["Deportes"]}

    assert client.post("/api/notes", json=body, headers=auth_headers).status_code == 201
    assert client.post("/api/notes", json=body, headers=auth_headers).status_code == 409
    # Otro texto sí se puede publicar enseguida.
    other = {**body, "content": "Otra cosa"}
    assert client.post("/api/notes", json=other, headers=auth_headers).status_code == 201


def test_only_the_author_can_delete_a_note(client, user, auth_headers):
    note = make_note(user, anonymous=True)
    stranger = other_user()
    stranger_headers = {
        "Authorization": f"Bearer {create_access_token(identity=str(stranger.id))}"}
    url = f"/api/notes/{note.note_id}"

    assert client.delete(url).status_code == 401
    assert client.delete(url, headers=stranger_headers).status_code == 403
    assert client.delete(url, headers=auth_headers).status_code == 200
    assert Notes.query.get(note.note_id) is None


def test_is_owner_flag_only_marks_my_notes(client, user, auth_headers):
    make_note(user, title="Mía", anonymous=True)
    make_note(other_user(), title="Ajena")

    feed = {n["title"]: n for n in client.get("/api/notes", headers=auth_headers).get_json()}
    assert feed["Mía"]["is_owner"] is True and feed["Ajena"]["is_owner"] is False
    # Sin token no hay is_owner: una nota anónima no revela a su autor.
    assert all("is_owner" not in n for n in client.get("/api/notes").get_json())


def test_note_detail_has_vote_counts_and_my_vote(client, user, auth_headers):
    note = make_note(user)
    voter = other_user()
    db.session.add(Votes(user_id=voter.id, note_id=note.note_id, vote_type=1))
    db.session.commit()
    voter_headers = {
        "Authorization": f"Bearer {create_access_token(identity=str(voter.id))}"}
    url = f"/api/notes/{note.note_id}"

    public = client.get(url).get_json()
    assert public["positive_votes"] == 1 and public["created_at"]
    mine = client.get(url, headers=voter_headers).get_json()
    assert mine["my_vote"] == 1 and mine["is_owner"] is False
    assert client.get(url, headers=auth_headers).get_json()["is_owner"] is True


def test_note_at_the_limit_is_accepted(client, user, auth_headers):
    make_note(user)  # crea la etiqueta
    body = {"title": "t" * MAX_LEN["title"], "content": "c" * MAX_LEN["content"],
            "tags": ["Deportes"]}
    response = client.post("/api/notes", json=body, headers=auth_headers)
    assert response.status_code == 201
    assert MAX_LEN["title"] == 30 and MAX_LEN["content"] == 250


def test_database_rejects_long_note_written_without_the_api(user):
    # Última barrera: aunque alguien escriba en la tabla saltándose la API,
    # la restricción CHECK de la base de datos no deja guardar la nota.
    import pytest
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError):
        make_note(user, title="x" * 31)
    db.session.rollback()


def test_comments_include_their_vote_counts(client, user, auth_headers):
    note = make_note(user)
    created = client.post(f"/api/notes/{note.note_id}/comments",
                          json={"content": "hola"}, headers=auth_headers).get_json()
    assert created["positive_votes"] == 0 and created["negative_votes"] == 0

    client.post("/api/vote", json={"comment_id": created["comment_id"], "vote_type": 1},
                headers=auth_headers)

    comments = client.get(f"/api/notes/{note.note_id}/comments").get_json()
    assert comments[0]["positive_votes"] == 1
    assert comments[0]["negative_votes"] == 0


# ---------- A07: login con Google ----------

def test_google_login_without_client_id_is_503(client, monkeypatch):
    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    monkeypatch.delenv("VITE_GOOGLE_CLIENT_ID", raising=False)
    response = client.post("/api/google-login", json={"token": "x"})
    assert response.status_code == 503


def test_google_login_checks_audience_with_env_client_id(client, monkeypatch):
    from api import routes

    monkeypatch.setenv("VITE_GOOGLE_CLIENT_ID", "nuestro-id.apps.googleusercontent.com")
    seen = {}

    def fake_verify(token, request, audience):
        seen["audience"] = audience
        return {"email": "nuevo@example.com", "email_verified": True,
                "given_name": "Nu", "family_name": "Evo"}

    monkeypatch.setattr(routes.id_token, "verify_oauth2_token", fake_verify)
    response = client.post("/api/google-login", json={"token": "abc"})
    assert response.status_code == 200
    assert seen["audience"] == "nuestro-id.apps.googleusercontent.com"


def test_google_login_rejects_bad_token(client, monkeypatch):
    from api import routes

    monkeypatch.setenv("VITE_GOOGLE_CLIENT_ID", "nuestro-id.apps.googleusercontent.com")

    def fake_verify(token, request, audience):
        # Lo que hace google-auth con un token de otra app o caducado.
        raise ValueError("Token has wrong audience")

    monkeypatch.setattr(routes.id_token, "verify_oauth2_token", fake_verify)
    assert client.post("/api/google-login", json={"token": "abc"}).status_code == 400
    # Sin token o con un tipo raro no llega ni a llamar a Google.
    assert client.post("/api/google-login", json={}).status_code == 400
    assert client.post("/api/google-login", json={"token": 123}).status_code == 400


def test_google_login_rejects_unverified_email(client, monkeypatch):
    from api import routes

    monkeypatch.setenv("VITE_GOOGLE_CLIENT_ID", "nuestro-id.apps.googleusercontent.com")
    monkeypatch.setattr(routes.id_token, "verify_oauth2_token",
                        lambda t, r, a: {"email": "x@example.com", "email_verified": False})
    assert client.post("/api/google-login", json={"token": "abc"}).status_code == 400
