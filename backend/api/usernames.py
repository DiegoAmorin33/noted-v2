"""Reglas del nombre de usuario (el @ público de cada persona).

- De 3 a 20 caracteres: letras sin tilde, números, "_" y ".".
- Sin "@": así nadie pone su email como nombre público por error.
- Único sin distinguir mayúsculas: "Diego" y "diego" son el mismo. Lo
  garantiza un índice único sobre lower(username) en la base de datos; aquí
  lo comprobamos antes para dar un mensaje claro.
"""
import re
import unicodedata

from sqlalchemy import func

from api.models import User

USERNAME_RE = re.compile(r"^[A-Za-z0-9_.]{3,20}$")
MIN_LEN, MAX_LEN = 3, 20

RULES = "Usa de 3 a 20 caracteres: letras sin tilde, números, '_' o '.'."


def username_error(username):
    """Mensaje de error si el nombre no cumple las reglas; None si es válido."""
    if not isinstance(username, str) or not USERNAME_RE.match(username):
        return f"Nombre de usuario no válido. {RULES}"
    if username.startswith(".") or username.endswith(".") or ".." in username:
        return "El nombre de usuario no puede empezar ni terminar en '.' ni tener '..'."
    return None


def username_taken(username, exclude_user_id=None):
    query = User.query.filter(func.lower(User.username) == username.lower())
    if exclude_user_id is not None:
        query = query.filter(User.id != exclude_user_id)
    return query.first() is not None


def find_user(username):
    return User.query.filter(func.lower(User.username) == username.lower()).first()


def _clean(text):
    """'José Pérez' -> 'jose.perez'; quita tildes y caracteres no permitidos."""
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    text = re.sub(r"\s+", ".", text.strip().lower())
    text = re.sub(r"[^a-z0-9_.]", "", text)
    text = re.sub(r"\.{2,}", ".", text).strip(".")
    return text[:MAX_LEN - 3]  # deja sitio para un número al final


def suggest_username(*candidates, is_taken=username_taken):
    """Primer nombre válido y libre a partir de los candidatos (nombre, email...).

    Si está ocupado, añade 2, 3, 4... ("diego", "diego2", "diego3").
    """
    base = next((c for c in (_clean(x) for x in candidates) if len(c) >= MIN_LEN), "usuario")
    if not is_taken(base):
        return base
    n = 2
    while is_taken(f"{base}{n}"):
        n += 1
    return f"{base}{n}"
