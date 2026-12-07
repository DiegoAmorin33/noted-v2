from api.routes import api, bcrypt
import os
from flask import Flask, request, jsonify, url_for, send_from_directory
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
static_file_dir = os.path.join(os.path.dirname(
    os.path.realpath(__file__)), '../dist/')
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


# CORS: solo los orígenes del frontend pueden llamar a la API desde el navegador.
# FRONTEND_URL admite varias URLs separadas por comas (p. ej. producción y preview).
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in require_env("FRONTEND_URL", "http://localhost:3000").split(",")
    if origin.strip()
]
CORS(app, origins=allowed_origins)

# Configuración de la base de datos
db_url = require_env("DATABASE_URL", "sqlite:////tmp/test.db")
app.config['SQLALCHEMY_DATABASE_URI'] = db_url.replace(
    "postgres://", "postgresql://", 1)

app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
MIGRATE = Migrate(app, db, compare_type=True)
db.init_app(app)


bcrypt.init_app(app)

app.config["JWT_SECRET_KEY"] = require_env(
    "JWT_SECRET_KEY", "clave-solo-para-desarrollo-local")
app.config["JWT_CSRF_PROTECTION"] = False
app.config["UPLOAD_FOLDER"] = "src/front/assets/img/ProfilePictures"

UPLOAD_FOLDER = 'src/front/assets/img/ProfilePictures'
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

jwt = JWTManager(app)

# Flask-Admin (/admin) no tiene login: cualquiera podría ver y editar usuarios
# y notas. Por eso solo se activa en desarrollo local, nunca en producción.
if ENV == "development":
    setup_admin(app)
setup_commands(app)

# Registra el blueprint de la API
app.register_blueprint(api, url_prefix='/api')

# Handle/serialize errors like a JSON object


@app.errorhandler(APIException)
def handle_invalid_usage(error):
    return jsonify(error.to_dict()), error.status_code

# generate sitemap with all your endpoints


@app.route('/')
def sitemap():
    if ENV == "development":
        return generate_sitemap(app)
    return send_from_directory(static_file_dir, 'index.html')

# any other endpoint will try to serve it like a static file


@app.route('/<path:path>', methods=['GET'])
def serve_any_other_file(path):
    if not os.path.isfile(os.path.join(static_file_dir, path)):
        path = 'index.html'
    response = send_from_directory(static_file_dir, path)
    response.cache_control.max_age = 0  # avoid cache memory
    return response


# this only runs if `$ python src/main.py` is executed
if __name__ == '__main__':
    PORT = int(os.environ.get('PORT', 3001))
    app.run(host='0.0.0.0', port=PORT, debug=True)
