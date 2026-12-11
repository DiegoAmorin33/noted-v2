"""Nombre de usuario único y perfiles públicos."""
import pytest
from flask_jwt_extended import create_access_token

from api.models import db, Notes, Tags, User
from api.usernames import suggest_username, username_error
from tests.test_security import SIGNUP, captcha


@pytest.mark.parametrize("name", ["ana", "Diego_33", "diego.amorin", "a" * 20])
def test_valid_usernames(name):
    assert username_error(name) is None


@pytest.mark.parametrize("name", ["ab", "a" * 21, "yo@gmail.com", "con espacio",
                                  "josé", ".diego", "diego.", "die..go", None, 123])
def test_invalid_usernames(name):
    assert username_error(name) is not None


def test_suggest_username_cleans_and_avoids_taken():
    taken = {"jose.perez", "jose.perez2"}
    assert suggest_username("José Pérez", is_taken=taken.__contains__) == "jose.perez3"
    assert suggest_username("", "x", "amorinoficial33", is_taken=lambda u: False) == "amorinoficial33"
    assert suggest_username("", is_taken=lambda u: False) == "usuario"


def test_register_rejects_email_as_username_and_case_duplicates(client, app, monkeypatch):
    captcha(monkeypatch)
    assert client.post("/api/user", json={**SIGNUP, "username": "c@example.com"}).status_code == 400
    assert client.post("/api/user", json=SIGNUP).status_code == 201
    dup = {**SIGNUP, "email": "otra@example.com", "username": "CARLA"}
    response = client.post("/api/user", json=dup)
    assert response.status_code == 400 and "en uso" in response.get_json()["error"]


def test_change_username(client, user, auth_headers):
    other = User(email="b@example.com", username="Bea", password_hash="x",
                 is_active=True, first_name="B", last_name="B")
    db.session.add(other)
    db.session.commit()
    url = "/api/profile/username"

    assert client.put(url, json={"username": "bad name"}, headers=auth_headers).status_code == 400
    assert client.put(url, json={"username": "bea"}, headers=auth_headers).status_code == 409
    assert client.put(url, json={"username": "ANA"}, headers=auth_headers).status_code == 200  # el suyo, en mayúsculas
    assert client.put(url, json={"username": "ana.nueva"}, headers=auth_headers).get_json() == {"username": "ana.nueva"}
    assert client.put(url, json={"username": "x1y"}).status_code == 401


def _note(user, title, anonymous):
    tag = Tags.query.first() or Tags(name="Deportes", color_hex="#1ea546")
    n = Notes(title=title, content="c", user_id=user.id, is_anonymous=anonymous)
    n.tags.append(tag)
    db.session.add(n)
    db.session.commit()
    return n


def test_public_profile_hides_anonymous_notes_and_email(client, user, auth_headers):
    _note(user, "Pública", anonymous=False)
    _note(user, "Secreta", anonymous=True)

    response = client.get("/api/users/ANA")  # sin distinguir mayúsculas
    data = response.get_json()

    assert response.status_code == 200
    assert data["username"] == "ana" and data["is_me"] is False
    assert [n["title"] for n in data["notes"]] == ["Pública"]
    assert b"Secreta" not in response.data
    assert b"ana@example.com" not in response.data and "email" not in data
    assert client.get("/api/users/ana", headers=auth_headers).get_json()["is_me"] is True
    assert client.get("/api/users/nadie").status_code == 404
