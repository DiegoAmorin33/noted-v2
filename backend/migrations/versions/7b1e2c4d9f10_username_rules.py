"""Nombres de usuario válidos y únicos sin distinguir mayúsculas

1) Arregla los nombres que no cumplen las reglas nuevas (por ejemplo, un email
   usado como nombre de usuario) o que chocan con otro al ignorar mayúsculas:
   les asigna uno válido a partir del propio nombre o del email.
2) Crea un índice único sobre lower(username).

Revision ID: 7b1e2c4d9f10
Revises: df605bc7a26c
"""
import re
import unicodedata

from alembic import op
import sqlalchemy as sa

revision = '7b1e2c4d9f10'
down_revision = 'df605bc7a26c'
branch_labels = None
depends_on = None

# Copia de las reglas de api/usernames.py: una migración no debe importar el
# código de la app, que puede cambiar después y romper migraciones antiguas.
VALID = re.compile(r"^[A-Za-z0-9_.]{3,20}$")


def _valid(u):
    return bool(u and VALID.match(u) and not u.startswith(".")
                and not u.endswith(".") and ".." not in u)


def _clean(text):
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    text = re.sub(r"\s+", ".", text.strip().lower())
    text = re.sub(r"[^a-z0-9_.]", "", text)
    text = re.sub(r"\.{2,}", ".", text).strip(".")
    return text[:17]


def upgrade():
    conn = op.get_bind()
    users = conn.execute(sa.text(
        'SELECT id, username, email, first_name, last_name FROM "user" ORDER BY id')).fetchall()
    used = set()
    for uid, username, email, first, last in users:
        if _valid(username) and username.lower() not in used:
            used.add(username.lower())
            continue
        base = next((c for c in (_clean(username.split("@")[0] if username else ""),
                                 _clean((email or "").split("@")[0]),
                                 _clean(f"{first} {last}")) if len(c) >= 3), "usuario")
        new, n = base, 2
        while new in used:
            new, n = f"{base}{n}", n + 1
        used.add(new)
        conn.execute(sa.text('UPDATE "user" SET username = :u WHERE id = :id'),
                     {"u": new, "id": uid})

    op.create_index("ix_user_username_lower", "user",
                    [sa.text("lower(username)")], unique=True)


def downgrade():
    op.drop_index("ix_user_username_lower", table_name="user")
