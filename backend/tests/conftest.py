import os

import pytest

# La app lee estas variables al importarse, así que se definen antes.
os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("JWT_SECRET_KEY", "clave-solo-para-tests")
os.environ.setdefault("FLASK_DEBUG", "0")

from flask_jwt_extended import create_access_token  # noqa: E402

from app import app as flask_app  # noqa: E402
from api.models import db, User  # noqa: E402


@pytest.fixture
def app():
    flask_app.config.update(TESTING=True)
    with flask_app.app_context():
        db.create_all()
        yield flask_app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def user(app):
    u = User(email="ana@example.com", username="ana", password_hash="x",
             is_active=True, first_name="Ana", last_name="Test")
    db.session.add(u)
    db.session.commit()
    return u


@pytest.fixture
def auth_headers(user):
    token = create_access_token(identity=str(user.id))
    return {"Authorization": f"Bearer {token}"}
