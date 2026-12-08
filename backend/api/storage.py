"""Fotos de perfil en Vercel Blob.

Vercel ejecuta la API como funciones serverless: su disco es de solo lectura y
no se conserva entre peticiones, así que las fotos no pueden guardarse en una
carpeta del servidor. Se suben a Vercel Blob (almacenamiento de archivos con
CDN) y en la base de datos solo se guarda la URL pública.

Credenciales: el SDK lee BLOB_READ_WRITE_TOKEN del entorno. Vercel la crea al
conectar el store al proyecto; en local hay que copiarla en el .env.
"""

from vercel.blob import BlobNotFoundError
from vercel.blob.sync import delete_blob, put_blob

# Límite de tamaño de la foto (2 MB). Rechazar archivos grandes evita gastar
# memoria y almacenamiento con subidas abusivas (OWASP A06, diseño inseguro).
MAX_PHOTO_BYTES = 2 * 1024 * 1024

# "Firmas" (magic bytes) con las que empieza cada formato de imagen permitido.
# Se comprueba el contenido real del archivo y no solo su extensión, porque la
# extensión la elige el cliente y puede mentir.
_SIGNATURES = {
    b"\x89PNG\r\n\x1a\n": ("png", "image/png"),
    b"\xff\xd8\xff": ("jpg", "image/jpeg"),
}


def detect_image_type(data):
    """Devuelve (extensión, content_type) si data es PNG o JPEG, o None."""
    for signature, image_type in _SIGNATURES.items():
        if data.startswith(signature):
            return image_type
    return None


def upload_profile_picture(user_id, data, image_type):
    """Sube la foto y devuelve su URL pública."""
    extension, content_type = image_type
    result = put_blob(
        f"profile-pictures/user_{user_id}.{extension}",
        data,
        access="public",
        content_type=content_type,
        # Un sufijo aleatorio da una URL nueva en cada subida: así el navegador
        # no muestra la foto antigua desde su caché y nadie puede adivinar la URL.
        add_random_suffix=True,
    )
    return result.url


def delete_profile_picture(url):
    """Borra una foto de Blob. Si ya no existe, no es un error."""
    if not url or not url.startswith("https://"):
        return
    try:
        delete_blob(url)
    except BlobNotFoundError:
        pass
