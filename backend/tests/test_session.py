"""Tests de las respuestas de sesión caducada o no válida."""
import datetime

from flask_jwt_extended import create_access_token


def test_session_lasts_one_hour(app):
    assert app.config["JWT_ACCESS_TOKEN_EXPIRES"] == datetime.timedelta(hours=1)


def test_expired_token_returns_code(client, user):
    token = create_access_token(
        identity=str(user.id), expires_delta=datetime.timedelta(seconds=-1))

    response = client.get("/api/profile",
                          headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
    assert response.json["code"] == "token_expired"


def test_invalid_token_returns_code_without_details(client):
    response = client.get("/api/profile",
                          headers={"Authorization": "Bearer no-es-un-jwt"})

    assert response.status_code == 401
    assert response.json == {"msg": "Sesión no válida", "code": "token_invalid"}
