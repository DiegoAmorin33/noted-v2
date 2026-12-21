from flask import Flask, request, jsonify, url_for, Blueprint, redirect, flash, current_app
from api.models import db, User, Notes, Tags, Comments, Votes
from api.usernames import username_error, username_taken, find_user, suggest_username
from api.utils import generate_sitemap, APIException
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from flask_jwt_extended import create_access_token
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
import datetime
import os
from sqlalchemy import func
from sqlalchemy.orm import selectinload
from vercel.blob import BlobError

from api.storage import (
    MAX_PHOTO_BYTES,
    delete_profile_picture,
    detect_image_type,
    upload_profile_picture as upload_profile_picture_to_blob,
)

from api.models import UserNoteFavorites
from api.models import NOTE_CONTENT_MAX, NOTE_TITLE_MAX
import requests
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

api = Blueprint('api', __name__)
bcrypt = Bcrypt()


# ---------- Validación de entrada (OWASP A05: inyección / datos no fiables) ----------
# Longitudes máximas. Las que tienen columna String(n) en models.py coinciden
# con ese n: así un texto largo da un 400 claro en vez de un error de la base
# de datos. Las columnas Text no tienen límite, así que lo ponemos aquí.
MAX_LEN = {
    # Notas cortas, como un post-it de verdad. Coinciden con las
    # restricciones de la tabla notes (NOTE_TITLE_MAX y NOTE_CONTENT_MAX).
    "title": NOTE_TITLE_MAX,
    "content": NOTE_CONTENT_MAX,
    "comment": 1000,
    "bio": 250,
    "username": 50,
    "first_name": 100,
    "last_name": 100,
    "email": 120,
    # bcrypt solo usa los primeros 72 bytes; 128 deja margen y evita que
    # alguien mande megas de "contraseña" para gastar CPU al hashear.
    "password": 128,
}


def clean_text(body, field, label, required=True, max_len=None):
    """Lee body[field] como texto, sin espacios sobrantes y con longitud máxima.

    Devuelve (valor, None) si es válido o (None, mensaje_de_error) si no.
    """
    value = body.get(field) if isinstance(body, dict) else None
    if value is None or (isinstance(value, str) and not value.strip()):
        if required:
            return None, f"El campo {label} es obligatorio."
        return "", None
    if not isinstance(value, str):
        return None, f"El campo {label} debe ser texto."
    value = value.strip()
    limit = max_len or MAX_LEN.get(field)
    if limit and len(value) > limit:
        return None, f"El campo {label} admite como máximo {limit} caracteres."
    return value, None


def server_error(msg="Ocurrió un error inesperado. Inténtalo de nuevo."):
    """Respuesta 500 sin detalles internos (OWASP A10: manejo de errores).

    El detalle (traza completa) va solo a los logs del servidor, nunca al
    navegador: un mensaje de la base de datos puede revelar tablas o datos.
    """
    current_app.logger.exception("Error interno en la API")
    return jsonify({"msg": msg}), 500


TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


def verify_captcha(token):
    """Comprueba con Cloudflare Turnstile que el registro lo hace una persona.

    Devuelve None si todo va bien, o (mensaje, código_http) si no.
    El token lo genera el widget del navegador; aquí lo validamos en el
    servidor, porque un bot puede llamar a la API sin pasar por el navegador.
    Docs: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
    """
    secret = os.getenv("TURNSTILE_SECRET_KEY")
    if not secret:
        # En local se puede trabajar sin captcha. En producción no: si falta
        # la clave, mejor no dejar registrarse que dejar pasar a los bots.
        if os.getenv("FLASK_DEBUG") == "1":
            return None
        current_app.logger.error("Falta TURNSTILE_SECRET_KEY: registro bloqueado")
        return "El registro no está disponible ahora mismo.", 503

    if not isinstance(token, str) or not token or len(token) > 2048:
        return "Completa la verificación anti-bots.", 400

    payload = {"secret": secret, "response": token}
    # IP del visitante (opcional para Cloudflare). En Vercel llega en
    # X-Forwarded-For; el primer valor es el cliente.
    client_ip = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    if client_ip:
        payload["remoteip"] = client_ip

    try:
        response = requests.post(TURNSTILE_VERIFY_URL, data=payload, timeout=5)
        result = response.json()
    except (requests.RequestException, ValueError):
        current_app.logger.exception("No se pudo contactar con Turnstile")
        return "No se pudo verificar el captcha. Inténtalo de nuevo.", 503

    if not result.get("success"):
        return "La verificación anti-bots ha fallado. Inténtalo de nuevo.", 400
    return None


def optional_user_id():
    """Id del usuario si la petición trae un token válido; si no, None."""
    try:
        verify_jwt_in_request(optional=True)
        identity = get_jwt_identity()
        return int(identity) if identity is not None else None
    except Exception:
        # Token caducado o mal formado: se trata como visitante anónimo.
        return None



def profile_picture_url(user):
    """URL pública de la foto de perfil del usuario, o None si no tiene."""
    if user.profile_image_url and user.profile_image_url.startswith("https://"):
        return user.profile_image_url
    # Fotos antiguas guardadas como nombre de archivo en el disco del servidor:
    # en Vercel ya no existen, así que se tratan como si no hubiera foto.
    return None


@api.route('/profile/upload-picture', methods=['POST'])
@jwt_required()
def upload_profile_picture():
    current_user_id = int(get_jwt_identity())
    user = db.session.get(User, current_user_id)
    if not user:
        return jsonify({"error": "Usuario no encontrado"}), 404

    file = request.files.get('file')
    if file is None or file.filename == '':
        return jsonify({"error": "No se ha enviado ninguna imagen"}), 400

    # Se lee como máximo un byte más del límite: si sobra, el archivo es grande.
    data = file.stream.read(MAX_PHOTO_BYTES + 1)
    if len(data) > MAX_PHOTO_BYTES:
        return jsonify({"error": "La imagen no puede superar los 2 MB"}), 413

    image_type = detect_image_type(data)
    if image_type is None:
        return jsonify({"error": "Solo se admiten imágenes PNG o JPEG"}), 400

    try:
        new_url = upload_profile_picture_to_blob(current_user_id, data, image_type)
    except BlobError:
        # El detalle va al log del servidor, no al usuario (OWASP A10).
        current_app.logger.exception("Error al subir la foto de perfil a Blob")
        return jsonify({"error": "No se pudo guardar la imagen. Inténtalo más tarde."}), 502

    old_url = user.profile_image_url
    user.profile_image_url = new_url
    db.session.commit()

    # La foto anterior se borra después de guardar la nueva, para no dejar
    # nunca al usuario sin foto si algo falla a mitad.
    try:
        delete_profile_picture(old_url)
    except BlobError:
        current_app.logger.warning("No se pudo borrar la foto anterior de Blob")

    return jsonify({
        "message": "Foto de perfil actualizada",
        "profile_picture_url": new_url,
    }), 200


@api.route('/profile/my-picture', methods=['GET'])
@jwt_required()
def get_my_profile_picture():
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)

    if not user:
        return jsonify({"error": "User not found"}), 404

    url = profile_picture_url(user)
    if url:
        return jsonify({
            "has_picture": True,
            "profile_picture_url": url,
        }), 200
    else:
        return jsonify({
            "has_picture": False,
            "message": "No profile picture uploaded"
        }), 200


# CORS(api)


@api.route('/hello', methods=['POST', 'GET'])
def handle_hello():
    response_body = {
        "message": "Hello! I'm a message that came from the backend, check the network tab on the google inspector and you will see the GET request"
    }
    return jsonify(response_body), 200

# PAULO Endpoint para ver todos los tags


@api.route('/tags', methods=['GET'])
def get_tags():
    all_tags = Tags.query.all()
    serialized_tags = []
    for tag in all_tags:
        serialized_tags.append({
            "tag_id": tag.tag_id,
            "name": tag.name
        })
    return jsonify(serialized_tags), 200

# PAULO Endpoint para obtener todas las notas


@api.route('/notes', methods=['GET'])
def get_notes():
    try:
        all_notes = Notes.query.all()
        # Con sesión iniciada, cada nota trae también tu voto ("my_vote").
        # Antes el front hacía una petición /votes/my-vote por cada nota.
        user_id = optional_user_id()
        if user_id is not None:
            return jsonify(with_my_votes(all_notes, user_id)), 200
        return jsonify([note.serialize() for note in all_notes]), 200

    except Exception:
        return server_error()


@api.route('/notes/search', methods=['GET'])
def search_notes_by_tag():
    tag_query = request.args.get('tag', '').strip()

    # Buscar notas que contengan el tag especificado
    notes_with_tag = Notes.query.join(Notes.tags).filter(
        Tags.name.ilike(f'%{tag_query}%')
    ).distinct().all()

    serialized_notes = [note.serialize() for note in notes_with_tag]
    return jsonify(serialized_notes), 200

# PAULO Endpoint para obtener todos los comentarios de una nota


@api.route('/notes/<int:note_id>/comments', methods=['GET'])
def get_comments(note_id):
    note = Notes.query.get(note_id)
    if not note:
        return jsonify({"msg": "La nota no existe."}), 404
    # selectinload trae los votos y los autores de TODOS los comentarios en
    # una consulta por tabla. Sin él, serialize() haría dos consultas por
    # comentario (el problema "N+1": 50 comentarios = 100 consultas).
    comments = (Comments.query
                .options(selectinload(Comments.votes), selectinload(Comments.user))
                .filter_by(note_id=note_id)
                .order_by(Comments.created_at.asc(), Comments.comment_id.asc())
                .all())
    comments_list = [comment.serialize() for comment in comments]

    return jsonify(comments_list), 200

# PAULO Endpoint para crear una nueva nota


@api.route('/notes', methods=["POST"])
@jwt_required()  # un token activo es requerido
def create_note():
    # guardamos el id del user del token en la. variable current_user_ide
    current_user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}  # recibimos los datos del front en json

    title, error = clean_text(body, "title", "título")
    if error:
        return jsonify({"msg": error}), 400
    content, error = clean_text(body, "content", "contenido")
    if error:
        return jsonify({"msg": error}), 400

    tag_names = body.get('tags')  # esperamos una lista de tags
    # <-- Leemos el campo, con un valor por defecto
    is_anonymous = body.get('is_anonymous', False)
    if not isinstance(is_anonymous, bool):
        return jsonify({"msg": "is_anonymous debe ser true o false"}), 400

    # validamos que sea una lista y que no este vacia
    if not isinstance(tag_names, list) or not tag_names:
        return jsonify({"msg": "Los tags deben ser una lista no vacía"}), 400
    if len(tag_names) > 5 or not all(isinstance(t, str) for t in tag_names):
        return jsonify({"msg": "Elige entre 1 y 5 etiquetas válidas"}), 400

    # Evita notas duplicadas: si este usuario publicó exactamente el mismo
    # título y texto hace menos de 2 minutos, es un doble envío (doble clic,
    # reintento por conexión lenta...). Respondemos 409 Conflict.
    since = datetime.datetime.utcnow() - datetime.timedelta(minutes=2)
    duplicate = Notes.query.filter(
        Notes.user_id == int(current_user_id),
        Notes.title == title,
        Notes.content == content,
        Notes.created_at >= since,
    ).first()
    if duplicate:
        return jsonify({"msg": "Ya publicaste esta nota hace un momento."}), 409

    new_note = Notes(  # creamos una nueva instancia de Notes
        title=title,
        content=content,
        user_id=current_user_id,
        is_anonymous=is_anonymous,
    )

    try:  # agregamos los tags a la nota
        for tag_name in tag_names:
            # buscamos el tag en la db
            tag = Tags.query.filter_by(name=tag_name).first()
            if not tag:
                return jsonify({"msg": f"El tag '{tag_name}' no existe."}), 400
            new_note.tags.append(tag)  # si existe, lo agregamos a la nota

        db.session.add(new_note)
        db.session.commit()  # guardamos
    except Exception:
        # si hay errores nos vamos a 0 para evitar que la informacion se quede en el aire
        db.session.rollback()
        return server_error()

    return jsonify(new_note.serialize()), 201

# endpoint para crear un nuevo usuario


@api.route('/user', methods=['POST'])
def create_user():

    data = request.get_json(silent=True) or {}

    captcha_error = verify_captcha(data.get("captcha_token"))
    if captcha_error:
        message, status = captcha_error
        return jsonify({"error": message}), status

    fields = {}
    for field, label in [("email", "email"), ("password", "contraseña"),
                         ("first_name", "nombre"), ("last_name", "apellido"),
                         ("username", "nombre de usuario")]:
        value, error = clean_text(data, field, label)
        if error:
            return jsonify({"error": error}), 400
        fields[field] = value
    email = fields["email"].lower()
    password = data.get("password")  # sin strip: los espacios cuentan
    first_name = fields["first_name"]
    last_name = fields["last_name"]
    username = fields["username"]

    if "@" not in email:
        return jsonify({"error": "El email no es válido"}), 400

    if len(password) < 8:
        return jsonify({"error": "La contraseña debe tener al menos 8 caracteres"}), 400

    if User.query.filter(func.lower(User.email) == email).first():
        return jsonify({"error": "El correo electrónico ya está en uso"}), 400

    error = username_error(username)
    if error:
        return jsonify({"error": error}), 400
    if username_taken(username):
        return jsonify({"error": "El nombre de usuario ya está en uso"}), 400

    hashed_password = bcrypt.generate_password_hash(password).decode('utf-8')

    new_user = User(
        email=email,
        # password_hash=password,
        password_hash=hashed_password,
        first_name=first_name,
        last_name=last_name,
        username=username,
        is_active=True
    )

    # hashed_password = bcrypt.generate_password_hash(password)
    # User.password = hashed_password

    db.session.add(new_user)
    db.session.commit()

    return jsonify({"message": "Usuario creado exitosamente"}), 201

# endpoint para login y creacion de token


@api.route('/token', methods=['POST'])
def create_token():

    data = request.get_json(silent=True) or {}
    email = data.get("email")
    password = data.get("password")

    # Mismo mensaje en todos los casos para no revelar qué emails existen.
    if (not isinstance(email, str) or not isinstance(password, str)
            or len(password) > MAX_LEN["password"]):
        return jsonify({"error": "Email o contraseña invalida"}), 401

    # Comparación sin mayúsculas: hay cuentas antiguas guardadas con ellas.
    user = User.query.filter(
        func.lower(User.email) == email.strip().lower()).first()

    if user is None or not user.password_hash:
        return jsonify({"error": "Email o contraseña invalida"}), 401

    if not bcrypt.check_password_hash(user.password_hash, password):
        return jsonify({"error": "Email o contraseña invalida"}), 401

    access_token = create_access_token(identity=str(user.id))
    return jsonify(access_token=access_token)

# GET /api/users se ha eliminado: era público y devolvía el email de todos
# los usuarios (OWASP A01, control de acceso roto). El front no lo usaba.


# PAULO Endpoint para crear un nuevo comentario en una nota


@api.route('/notes/<int:note_id>/comments', methods=["POST"])  # deco inicial
@jwt_required()  # deco de token
def create_comment(note_id):
    # guardamos el id del user del token en la. variable current_user_ide
    current_user_id = get_jwt_identity()
    body = request.get_json(silent=True) or {}  # recibimos los datos del front en json
    comment_content, error = clean_text(
        body, "content", "comentario", max_len=MAX_LEN["comment"])
    if error:
        return jsonify({"msg": error}), 400
    if Notes.query.get(note_id) is None:
        return jsonify({"msg": "La nota no existe."}), 404

    new_comment = Comments(  # si todo es okey, creamos una nueva intancia en la db de comments y basicamente creamso un nuevo comentario
        content=comment_content,
        user_id=current_user_id,
        note_id=note_id
    )
    db.session.add(new_comment)  # nos preparamos par aguardar lo que recibimos
    try:
        db.session.commit()  # guardamos
        return jsonify(new_comment.serialize()), 201
    except Exception:
        db.session.rollback()
        return server_error()

# MAIN Endpoint para perfil (ahora incluye la bio)


@api.route('/profile', methods=['GET'])
@jwt_required()
def get_profile():
    current_user_id = get_jwt_identity()
    user = User.query.get(int(current_user_id))

    if user is None:
        return jsonify({"error": "Usuario no encontrado"}), 404

    picture_url = profile_picture_url(user)

    return jsonify({
        "id": user.id,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "bio": user.bio or "",
        "profile_picture_url": picture_url,
        "has_profile_picture": bool(picture_url)
    })

# MAIN NUEVO ENDPOINT: Obtener notas del usuario actual


def with_my_votes(notes, user_id):
    """Serializa las notas y añade "my_vote" (1, -1 o 0): lo que votó este usuario.

    Una sola consulta para todas las notas, en vez de que el front pida
    /votes/my-vote nota por nota. Así la tarjeta sale ya marcada si votaste.
    """
    ids = [n.note_id for n in notes]
    mine = {}
    if ids:
        rows = Votes.query.filter(Votes.user_id == int(user_id),
                                  Votes.note_id.in_(ids)).all()
        mine = {v.note_id: v.vote_type for v in rows}
    uid = int(user_id)
    # is_owner: si la nota es tuya (para enseñarte la papelera). Solo se
    # calcula con tu propio token, así que no revela autores de notas anónimas
    # a nadie más. Borrar de verdad lo decide DELETE /notes/<id>, no esto.
    return [{**n.serialize(), "my_vote": mine.get(n.note_id, 0),
             "is_owner": n.user_id == uid} for n in notes]


@api.route('/profile/notes', methods=['GET'])
@jwt_required()
def get_user_notes():
    try:
        current_user_id = get_jwt_identity()
        # Más recientes primero. Usamos el mismo serialize() que el feed para
        # que el front pinte estas notas con la misma tarjeta (etiquetas con
        # color, votos, comentarios y si es anónima).
        user_notes = (Notes.query.filter_by(user_id=current_user_id)
                      .order_by(Notes.created_at.desc()).all())
        return jsonify(with_my_votes(user_notes, current_user_id)), 200

    except Exception:
        return server_error()

# Endpoint para obtener una nota por ID


@api.route('/notes/<int:note_id>', methods=['GET'])
def get_note_by_id(note_id):
    note = Notes.query.get(note_id)
    if not note:
        return jsonify({"msg": "Nota no encontrada"}), 404

    # Mismo formato que el feed (serialize): votos, fecha, etiquetas con color
    # y autor solo si no es anónima. Antes este endpoint armaba su propio
    # diccionario sin los contadores de votos, y el detalle mostraba 0 likes.
    # Con token añadimos is_owner (si es tuya) y my_vote (lo que votaste).
    user_id = optional_user_id()
    if user_id is not None:
        serialized_note = with_my_votes([note], user_id)[0]
    else:
        serialized_note = {**note.serialize(), "is_owner": False}

    return jsonify(serialized_note), 200

# Endpoint para actualizar la bio del usuario


@api.route('/profile/username', methods=['PUT'])
@jwt_required()
def update_username():
    """Cambiar tu nombre de usuario (con las mismas reglas que al registrarte)."""
    user = User.query.get(int(get_jwt_identity()))
    data = request.get_json(silent=True) or {}
    username = data.get("username")
    username = username.strip() if isinstance(username, str) else username

    error = username_error(username)
    if error:
        return jsonify({"msg": error}), 400
    if username_taken(username, exclude_user_id=user.id):
        return jsonify({"msg": "Ese nombre de usuario ya está en uso"}), 409

    user.username = username
    try:
        db.session.commit()
    except Exception:
        # Dos personas pidiendo el mismo nombre a la vez: el índice único de
        # la base de datos frena a la segunda.
        db.session.rollback()
        return jsonify({"msg": "Ese nombre de usuario ya está en uso"}), 409
    return jsonify({"username": user.username}), 200


@api.route('/users/<string:username>', methods=['GET'])
def public_profile(username):
    """Perfil público: datos para mostrar y SOLO las notas no anónimas.

    El filtro de anónimas se hace aquí, en el servidor: si lo hiciera el front,
    cualquiera podría leer la respuesta y saber quién escribió una nota
    anónima. Tampoco se devuelve el email.
    """
    user = find_user(username)
    if user is None:
        return jsonify({"msg": "Usuario no encontrado"}), 404

    notes = (Notes.query.filter_by(user_id=user.id, is_anonymous=False)
             .order_by(Notes.created_at.desc()).all())
    viewer_id = optional_user_id()
    serialized = (with_my_votes(notes, viewer_id) if viewer_id is not None
                  else [n.serialize() for n in notes])

    return jsonify({
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "bio": user.bio or "",
        "profile_picture_url": profile_picture_url(user),
        "is_me": viewer_id == user.id,
        "notes": serialized,
    }), 200


@api.route('/profile/bio', methods=['PUT'])
@jwt_required()
def update_user_bio():
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)

    data = request.get_json(silent=True) or {}
    bio, error = clean_text(data, "bio", "bio", required=False)
    if error:
        return jsonify({"msg": error}), 400

    user.bio = bio
    db.session.commit()

    return jsonify({"message": "Bio actualizada exitosamente", "bio": user.bio}), 200


@api.route('/profile/remove-picture', methods=['DELETE'])
@jwt_required()
def remove_profile_picture():
    current_user_id = get_jwt_identity()
    user = User.query.get(current_user_id)

    if not user:
        return jsonify({"error": "Usuario no encontrado"}), 404

    if not user.profile_image_url:
        return jsonify({"error": "No hay foto de perfil para eliminar"}), 400

    try:
        delete_profile_picture(user.profile_image_url)
    except BlobError:
        # Si Blob falla, se quita igualmente de la base de datos: el usuario
        # deja de ver la foto, y el archivo huérfano se puede limpiar después.
        current_app.logger.warning("No se pudo borrar la foto de Blob")

    # Remove from database
    user.profile_image_url = None
    db.session.commit()

    return jsonify({"message": "Foto de perfil eliminada exitosamente"}), 200

# MAIN NUEVO ENDPOINT: para actualizar un comentario


@api.route('/comments/<int:comment_id>', methods=['PUT'])
@jwt_required()
def update_comment(comment_id):
    current_user_id = int(get_jwt_identity())
    body = request.get_json(silent=True) or {}
    new_content, error = clean_text(body, "comment", "comentario")
    if error:
        return jsonify({"msg": error}), 400

    comment = Comments.query.get(comment_id)
    if not comment:
        return jsonify({"msg": "Comentario no encontrado."}), 404

    if comment.user_id != current_user_id:
        return jsonify({"msg": "No tienes permiso para editar este comentario."}), 403

    comment.content = new_content
    comment.updated_at = datetime.datetime.utcnow()

    try:
        db.session.commit()
        return jsonify({
            "comment_id": comment.comment_id,
            "note_id": comment.note_id,
            "user_id": comment.user_id,
            "content": comment.content,
            "created_at": comment.created_at.isoformat() if comment.created_at else None,
            "updated_at": comment.updated_at.isoformat() if comment.updated_at else None
        }), 200
    except Exception:
        db.session.rollback()
        return server_error()

# MAIN NUEVO ENDPOINT: para eliminar un comentario


@api.route('/comments/<int:comment_id>', methods=['DELETE'])
@jwt_required()
def delete_comment(comment_id):
    current_user_id = int(get_jwt_identity())
    comment = Comments.query.get(comment_id)
    if not comment:
        return jsonify({"msg": "Comentario no encontrado."}), 404

    if comment.user_id != current_user_id:
        return jsonify({"msg": "No tienes permiso para eliminar este comentario."}), 403

    try:
        db.session.delete(comment)
        db.session.commit()
        return jsonify({"msg": "Comentario eliminado exitosamente."}), 200
    except Exception:
        db.session.rollback()
        return server_error()

# endpoint para eliminar una nota


@api.route('/notes/<int:note_id>', methods=['DELETE'])
@jwt_required()
def delete_note(note_id):
    current_user_id = get_jwt_identity()
    note = Notes.query.get(note_id)

    if not note:
        return jsonify({"msg": "Nota no encontrada"}), 404

    # validamos que sea el propio usuario el que elimina su nota
    if note.user_id != int(current_user_id):
        return jsonify({"msg": "No puedes eliminar notas que no son tuyas"}), 403

    try:
        db.session.delete(note)  # eliminamos
        db.session.commit()  # guardamos
        return jsonify({"msg": "Nota eliminada exitosamente"}), 200
    except Exception:
        # si hay errores nos vamos a 0 para evitar que la informacion se quede en el aire
        db.session.rollback()
        return server_error()

# NUEVO ENDPOINT: Para votar en notas y comentarios


@api.route('/vote', methods=['POST'])
@jwt_required()
def create_vote():
    current_user_id = get_jwt_identity()
    body = request.get_json()

    note_id = body.get('note_id')
    comment_id = body.get('comment_id')
    vote_type = body.get('vote_type')  # 1 para positivo, -1 para negativo

    # Validar que se vote solo en una cosa a la vez
    if not ((note_id and not comment_id) or (comment_id and not note_id)):
        return jsonify({"msg": "Debes votar en una nota o un comentario, no en ambos"}), 400

    if vote_type not in [1, -1]:
        return jsonify({"msg": "Tipo de voto inválido"}), 400

    # Buscar si ya existe un voto de este usuario
    if note_id:
        existing_vote = Votes.query.filter_by(
            user_id=current_user_id,
            note_id=note_id
        ).first()
    else:
        existing_vote = Votes.query.filter_by(
            user_id=current_user_id,
            comment_id=comment_id
        ).first()

    if existing_vote:
        # Pulsar otra vez el mismo voto lo quita (como en cualquier red
        # social). Antes devolvía 400 "Ya has votado", pero el front ya lo
        # trataba como "quitar voto" y salía un error.
        if existing_vote.vote_type == vote_type:
            db.session.delete(existing_vote)
            db.session.commit()
            return jsonify({"msg": "Voto eliminado", "action": "removed"}), 200
        else:
            # Si es diferente tipo, lo actualizamos
            existing_vote.vote_type = vote_type
            db.session.commit()
            return jsonify({"msg": "Voto actualizado", "action": "updated"}), 200
    else:
        # Crear nuevo voto
        new_vote = Votes(
            user_id=current_user_id,
            note_id=note_id,
            comment_id=comment_id,
            vote_type=vote_type
        )
        db.session.add(new_vote)
        db.session.commit()
        return jsonify({"msg": "Voto registrado", "action": "added"}), 201

# NUEVO ENDPOINT: Obtener conteo de votos para un elemento


@api.route('/votes/count', methods=['GET'])
def get_votes_count():
    note_id = request.args.get('note_id')
    comment_id = request.args.get('comment_id')

    if not note_id and not comment_id:
        return jsonify({"msg": "Se requiere note_id o comment_id"}), 400

    if note_id:
        positive_votes = Votes.query.filter_by(
            note_id=note_id, vote_type=1).count()
        negative_votes = Votes.query.filter_by(
            note_id=note_id, vote_type=-1).count()
    else:
        positive_votes = Votes.query.filter_by(
            comment_id=comment_id, vote_type=1).count()
        negative_votes = Votes.query.filter_by(
            comment_id=comment_id, vote_type=-1).count()

    return jsonify({
        "positive_votes": positive_votes,
        "negative_votes": negative_votes,
        "total_votes": positive_votes - negative_votes
    }), 200

# NUEVO ENDPOINT: Obtener el voto del usuario actual


@api.route('/votes/my-vote', methods=['GET'])
@jwt_required()
def get_my_vote():
    current_user_id = get_jwt_identity()
    note_id = request.args.get('note_id')
    comment_id = request.args.get('comment_id')

    if not note_id and not comment_id:
        return jsonify({"msg": "Se requiere note_id o comment_id"}), 400

    if note_id:
        vote = Votes.query.filter_by(
            user_id=current_user_id,
            note_id=note_id
        ).first()
    else:
        vote = Votes.query.filter_by(
            user_id=current_user_id,
            comment_id=comment_id
        ).first()

    if vote:
        return jsonify({"vote_type": vote.vote_type}), 200
    else:
        return jsonify({"vote_type": 0}), 200
    


 #----------------------- rutas para lista de favoritos

# Agregar nota a favoritos
@api.route('/favorites/<int:note_id>', methods=['POST'])
@jwt_required()
def add_favorite(note_id):
    current_user_id = get_jwt_identity()
    favorite = UserNoteFavorites.query.filter_by(user_id=current_user_id, note_id=note_id).first()
    if favorite:
        return jsonify({"msg": "Nota ya está en favoritos"}), 400

    note = Notes.query.get(note_id)
    if note is None:
        return jsonify({"msg": "Nota no encontrada"}), 404

    new_fav = UserNoteFavorites(user_id=current_user_id, note_id=note_id)
    db.session.add(new_fav)
    try:
        db.session.commit()
        return jsonify({"msg": "Nota agregada a favoritos"}), 201
    except Exception:
        db.session.rollback()
        return server_error()

# Eliminar nota de favoritos
@api.route('/favorites/<int:note_id>', methods=['DELETE'])
@jwt_required()
def remove_favorite(note_id):
    current_user_id = get_jwt_identity()
    favorite = UserNoteFavorites.query.filter_by(user_id=current_user_id, note_id=note_id).first()

    if favorite is None:
        return jsonify({"msg": "Nota no está en favoritos"}), 404

    db.session.delete(favorite)
    try:
        db.session.commit()
        return jsonify({"msg": "Nota removida de favoritos"}), 200
    except Exception:
        db.session.rollback()
        return server_error()

# Obtener lista de notas favoritas del usuario
@api.route('/favorites', methods=['GET'])
@jwt_required()
def get_favorites():
    current_user_id = get_jwt_identity()
    favorites = UserNoteFavorites.query.filter_by(user_id=current_user_id).all()

    notes = [Notes.query.get(fav.note_id) for fav in favorites]
    return jsonify(with_my_votes([n for n in notes if n], current_user_id)), 200


    #------------------ api de google

@api.route('/google-login', methods=['POST'])
def google_login():
    # El Client ID de Google no es secreto (también va en el navegador), pero
    # sí es el "audience" del token: Google firma cada ID token para un Client
    # ID concreto y aquí exigimos que sea el nuestro. Así un token emitido para
    # otra app no sirve para entrar en Noted. Se lee de la misma variable que
    # usa el front, para que los dos no puedan quedar desincronizados.
    client_id = os.getenv("GOOGLE_CLIENT_ID") or os.getenv("VITE_GOOGLE_CLIENT_ID")
    if not client_id:
        current_app.logger.error("Falta VITE_GOOGLE_CLIENT_ID: login con Google desactivado")
        return jsonify({"error": "El login con Google no está disponible ahora mismo."}), 503

    data = request.get_json(silent=True) or {}
    token = data.get("token")
    if not isinstance(token, str) or not token or len(token) > 4096:
        return jsonify({"error": "Token inválido"}), 400

    try:
        # Comprueba la firma (claves públicas de Google), la caducidad, el
        # emisor (accounts.google.com) y que el audience sea nuestro Client ID.
        idinfo = id_token.verify_oauth2_token(token, google_requests.Request(), client_id)
        if not idinfo.get('email_verified'):
            return jsonify({"error": "Token inválido"}), 400
        email = idinfo['email']
        first_name = idinfo.get('given_name', '')
        last_name = idinfo.get('family_name', '')

        user = User.query.filter_by(email=email).first()
        if not user:
            # Crear usuario si no existe
            user = User(
                email=email,
                first_name=first_name,
                last_name=last_name,
                # Nombre válido y libre: "diego.amorin", "diego.amorin2"...
                username=suggest_username(f"{first_name} {last_name}", email.split('@')[0]),
                password_hash="",  # vacío porque no se usa
                is_active=True
            )
            db.session.add(user)
            db.session.commit()

        access_token = create_access_token(identity=str(user.id))
        return jsonify(access_token=access_token), 200

    except ValueError:
        return jsonify({"error": "Token inválido"}), 400