
import click
from sqlalchemy import func

from api.models import db, User, Tags

# Etiquetas con las que arranca cualquier base de datos nueva.
# Los nombres coinciden con los que el front reconoce (en minúsculas) y los
# colores son los que ya usa NoteDetail.jsx.
INITIAL_TAGS = [
    ("Deportes", "#1EA546"),
    ("Culinario", "#309FD8"),
    ("Salud mental", "#EC6A23"),
    ("Relaciones amorosas", "#DF437E"),
]

"""
In this file, you can add as many commands as you want using the @app.cli.command decorator
Flask commands are usefull to run cronjobs or tasks outside of the API but sill in integration 
with youy database, for example: Import the price of bitcoin every night as 12am
"""
def setup_commands(app):

    @app.cli.command("seed-tags")
    def seed_tags():
        """Crea las etiquetas iniciales que falten.

        Es idempotente: se puede ejecutar en cada despliegue sin duplicar nada,
        porque solo inserta las etiquetas cuyo nombre (sin distinguir
        mayúsculas) todavía no existe. Las que ya existen no se tocan.
        """
        existing = {
            name for (name,) in db.session.query(func.lower(Tags.name)).all()
        }
        created = 0
        for name, color in INITIAL_TAGS:
            if name.lower() not in existing:
                db.session.add(Tags(name=name, color_hex=color))
                created += 1
        db.session.commit()
        print(f"Etiquetas iniciales: {created} creadas, "
              f"{len(INITIAL_TAGS) - created} ya existían.")
    
    """ 
    This is an example command "insert-test-users" that you can run from the command line
    by typing: $ flask insert-test-users 5
    Note: 5 is the number of users to add
    """
    @app.cli.command("insert-test-users") # name of our command
    @click.argument("count") # argument of out command
    def insert_test_users(count):
        print("Creating test users")
        for x in range(1, int(count) + 1):
            user = User()
            user.email = "test_user" + str(x) + "@test.com"
            user.password = "123456"
            user.is_active = True
            db.session.add(user)
            db.session.commit()
            print("User: ", user.email, " created.")

        print("All test users created")

    @app.cli.command("insert-test-data")
    def insert_test_data():
        pass