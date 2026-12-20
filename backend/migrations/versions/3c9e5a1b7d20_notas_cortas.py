"""Notas cortas: título de 30 caracteres y texto de 250 como máximo

Añade dos restricciones CHECK a la tabla notes. Van con NOT VALID: Postgres
las aplica a todas las notas nuevas y a las que se editen, pero no revisa las
que ya existen. Así la migración no falla si hay notas antiguas más largas
(se escribieron con el límite anterior de 100 y 5000) y no hay que recortar
el texto de nadie.

Revision ID: 3c9e5a1b7d20
Revises: 7b1e2c4d9f10
"""
from alembic import op

revision = '3c9e5a1b7d20'
down_revision = '7b1e2c4d9f10'
branch_labels = None
depends_on = None

# Copia de los valores de api/models.py: una migración no importa el código
# de la app, que puede cambiar después.
TITLE_MAX = 30
CONTENT_MAX = 250


def upgrade():
    op.execute(
        f"ALTER TABLE notes ADD CONSTRAINT notes_title_max_len "
        f"CHECK (length(title) <= {TITLE_MAX}) NOT VALID"
    )
    op.execute(
        f"ALTER TABLE notes ADD CONSTRAINT notes_content_max_len "
        f"CHECK (length(content) <= {CONTENT_MAX}) NOT VALID"
    )


def downgrade():
    op.execute("ALTER TABLE notes DROP CONSTRAINT IF EXISTS notes_content_max_len")
    op.execute("ALTER TABLE notes DROP CONSTRAINT IF EXISTS notes_title_max_len")
