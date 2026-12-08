from api.routes import api, bcrypt
import datetime
import os
from flask import Flask, request, jsonify, url_for
from flask_migrate import Migrate
from flask_bcrypt import Bcrypt
from flask_swagger import swagger

from api.utils import APIException, generate_sitemap
from api.models import db


from api.admin import setup_admin
from api.commands import setup_commands
from flask_jwt_extended import JWTManager
from flask_cors import CORS

ENV = "development" if os.getenv("FLASK_DEBUG") == "1" else "production"
app = Flask(__name__)
app.url_map.strict_slashes = False



def require_env(name, dev_default):
    """Lee una variable de entorno obligatoria.

    En desarrollo usa un valor por defecto para no complicar el arranque local.
    En producción, si falta, la app no arranca: es mejor fallar al desplegar
    que funcionar con un secreto conocido (que está en el repo público).
    """
    value = os.getenv(name)
    if value:
        return value
    if ENV == "development":
        return dev_default
    raise RuntimeError(f"Falta la variable de entorno obligatoria {name}")


# CORS: el front y la API comparten dominio (en Vercel con Services y en local
# con el proxy de Vite), así que por defecto no se permite ningún otro origen.
# Si algún día otro dominio necesita llamar a la API, se añade en FRONTEND_URL
# (varias URLs separadas por comas), nunca con "*".
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_URL", "").split(",")
    if origin.strip()
]
if allowed_origins:
    CORS(app, origins=allowed_origins)

# Configuración de la base de datos
db_url = require_env("DATABASE_URL", "sqlite:////tmp/test.db")
app.config['SQLALCHEMY_DATABASE_URI'] = db_url.replace(
    "postgres://", "postgresql://", 1)

app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Tamaño máximo de cualquier petición (3 MB): Flask la corta antes de leerla
# entera. La foto de perfil tiene su propio límite de 2 MB en api/storage.py.
app.config['MAX_CONTENT_LENGTH'] = 3 * 1024 * 1024
MIGRATE = Migrate(app, db, compare_type=True)
db.init_app(app)


bcrypt.init_app(app)

app.config["JWT_SECRET_KEY"] = require_env(
    "JWT_SECRET_KEY", "clave-solo-para-desarrollo-local")
app.config["JWT_CSRF_PROTECTION"] = False

# La sesión (el token JWT) dura 1 hora. Por defecto flask-jwt-extended usa
# 15 minutos; se fija aquí para que sea una decisión visible y no un valor oculto.
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = datetime.timedelta(hours=1)

jwt = JWTManager(app)


# Respuestas de sesión con un formato fijo: el front mira "code" para saber
# que tiene que cerrar la sesión, en vez de depender del texto del mensaje.
@jwt.expired_token_loader
def expired_token_callback(_jwt_header, _jwt_payload):
    return jsonify({"msg": "Tu sesión ha caducado", "code": "token_expired"}), 401


@jwt.invalid_token_loader
def invalid_token_callback(_reason):
    # El motivo exacto se omite a propósito: no hay que dar pistas a quien
    # manipula tokens (OWASP A07).
    return jsonify({"msg": "Sesión no válida", "code": "token_invalid"}), 401

# Flask-Admin (/admin) no tiene login: cualquiera podría ver y editar usuarios
# y notas. Por eso solo se activa en desarrollo local, nunca en producción.
if ENV == "development":
    setup_admin(app)
setup_commands(app)

# Registra el blueprint de la API
app.register_blueprint(api, url_prefix='/api')

# Handle/serialize errors like a JSON object


@app.errorhandler(413)
def handle_request_too_large(error):
    return jsonify({"error": "La petición es demasiado grande"}), 413


@app.errorhandler(APIException)
def handle_invalid_usage(error):
    return jsonify(error.to_dict()), error.status_code

# En desarrollo, "/" muestra el mapa de rutas de la API.
# El frontend lo sirve Vercel (servicio "web"), no Flask.
@app.route('/')
def sitemap():
    if ENV == "development":
        return generate_sitemap(app)
    return jsonify({"msg": "Not found"}), 404


# this only runs if `$ python src/main.py` is executed
if __name__ == '__main__':
    PORT = int(os.environ.get('PORT', 3001))
    app.run(host='0.0.0.0', port=PORT, debug=True)
