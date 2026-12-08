"""Tests de la subida de fotos de perfil a Vercel Blob.

Blob se sustituye por funciones falsas (monkeypatch): los tests no deben
depender de la red ni subir archivos de verdad.
"""
import io

import pytest
from vercel.blob import BlobError

from api import routes
from api.models import db, User
from api.storage import MAX_PHOTO_BYTES, detect_image_type

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 100
FAKE_URL = "https://abc.public.blob.vercel-storage.com/profile-pictures/user_1-x.png"


@pytest.fixture
def fake_blob(monkeypatch):
    calls = {"uploaded": [], "deleted": []}

    def fake_upload(user_id, data, image_type):
        calls["uploaded"].append((user_id, image_type))
        return FAKE_URL

    def fake_delete(url):
        calls["deleted"].append(url)

    monkeypatch.setattr(routes, "upload_profile_picture_to_blob", fake_upload)
    monkeypatch.setattr(routes, "delete_profile_picture", fake_delete)
    return calls


def upload(client, headers, data, filename="foto.png"):
    return client.post(
        "/api/profile/upload-picture",
        headers=headers,
        data={"file": (io.BytesIO(data), filename)},
        content_type="multipart/form-data",
    )


def test_detect_image_type_by_content_not_extension():
    assert detect_image_type(PNG) == ("png", "image/png")
    assert detect_image_type(JPEG) == ("jpg", "image/jpeg")
    assert detect_image_type(b"<script>alert(1)</script>") is None


def test_upload_requires_login(client):
    assert upload(client, {}, PNG).status_code == 401


def test_upload_saves_blob_url(client, user, auth_headers, fake_blob):
    response = upload(client, auth_headers, PNG)

    assert response.status_code == 200
    assert response.json["profile_picture_url"] == FAKE_URL
    assert db.session.get(User, user.id).profile_image_url == FAKE_URL
    assert fake_blob["uploaded"] == [(user.id, ("png", "image/png"))]


def test_upload_rejects_fake_image(client, auth_headers, fake_blob):
    # Un archivo de texto renombrado a .png no pasa: se mira el contenido.
    response = upload(client, auth_headers, b"no soy una imagen", "foto.png")

    assert response.status_code == 400
    assert fake_blob["uploaded"] == []


def test_upload_rejects_too_large(client, auth_headers, fake_blob):
    response = upload(client, auth_headers, PNG + b"\x00" * MAX_PHOTO_BYTES)

    assert response.status_code == 413
    assert fake_blob["uploaded"] == []


def test_new_photo_deletes_previous_one(client, user, auth_headers, fake_blob):
    old_url = "https://abc.public.blob.vercel-storage.com/old.png"
    user.profile_image_url = old_url
    db.session.commit()

    upload(client, auth_headers, PNG)

    assert fake_blob["deleted"] == [old_url]


def test_blob_failure_returns_neutral_error(client, auth_headers, monkeypatch):
    def broken_upload(*args):
        raise BlobError("detalle interno")

    monkeypatch.setattr(routes, "upload_profile_picture_to_blob", broken_upload)
    response = upload(client, auth_headers, PNG)

    assert response.status_code == 502
    assert "detalle interno" not in response.get_data(as_text=True)


def test_remove_picture(client, user, auth_headers, fake_blob):
    user.profile_image_url = FAKE_URL
    db.session.commit()

    response = client.delete("/api/profile/remove-picture", headers=auth_headers)

    assert response.status_code == 200
    assert fake_blob["deleted"] == [FAKE_URL]
    assert db.session.get(User, user.id).profile_image_url is None
