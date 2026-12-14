# Noted v2 — Red social de notas

[![CI](https://github.com/DiegoAmorin33/noted-v2/actions/workflows/ci.yml/badge.svg)](https://github.com/DiegoAmorin33/noted-v2/actions/workflows/ci.yml)

Aplicación web full stack donde la gente publica notas cortas, con su nombre o de forma anónima, las etiqueta, comenta, vota y guarda en favoritos.

**Demo:** https://noted-v2-swart.vercel.app

Noted nació como el proyecto final del bootcamp **Full Stack Software Developer de 4Geeks Academy** (septiembre de 2025), hecho en un equipo de 4 personas. **Noted v2** es mi continuación del proyecto en solitario: lo he desplegado en producción y lo he rediseñado, y he cuidado sobre todo la seguridad (OWASP Top 10:2025), los entornos, los tests y la integración continua.

| Modo claro | Modo noche |
| --- | --- |
| ![Inicio en modo claro](docs/screenshots/inicio-claro.png) | ![Inicio en modo noche](docs/screenshots/inicio-noche.png) |

<sub>Capturas con datos de ejemplo.</sub>

---

## Funcionalidades

- Registro con captcha e inicio de sesión con email y contraseña (JWT), o con Google.
- Publicar notas con tu nombre o de forma anónima, con 1 a 5 etiquetas.
- Buscar por título y ordenar por más recientes, más votadas o más comentadas.
- Comentarios: crear, editar y borrar los tuyos.
- Votos like / dislike en notas y comentarios, que se ven al instante.
- Favoritos.
- Perfil propio con foto, bio y nombre de usuario editable, y perfiles públicos en `/u/<usuario>`.
- Aviso de notas nuevas en el inicio, modo noche y diseño adaptado al móvil.

## Tecnologías

| Capa | Tecnologías |
| --- | --- |
| Frontend | React 18, React Router, Vite, Tailwind CSS v4, Motion |
| Backend | Python 3.13, Flask, SQLAlchemy, Flask-Migrate (Alembic), Flask-JWT-Extended, Flask-Bcrypt |
| Datos | PostgreSQL en Neon, fotos de perfil en Vercel Blob |
| Infraestructura | Vercel (front y API en el mismo proyecto), Vercel Firewall, Cloudflare Turnstile |
| Calidad | pytest, pip-audit, npm audit, GitHub Actions |

## Arquitectura

```mermaid
flowchart LR
    U[Navegador] -->|HTTPS| V

    subgraph V[Vercel]
        direction TB
        FW[Firewall<br/>límite de intentos] --> R{Rutas<br/>vercel.json}
        R -->|/api/*| API[Flask<br/>función serverless]
        R -->|resto| WEB[React + Vite<br/>archivos estáticos]
    end

    API -->|SQLAlchemy| DB[(Postgres<br/>Neon)]
    API -->|fotos| BLOB[(Vercel Blob)]
    API -->|verifica captcha| TS[Cloudflare Turnstile]
    API -->|verifica token| G[Google Sign-In]

    GH[GitHub Actions] -->|pg_dump diario, cifrado| DB
```

- **Un solo dominio.** `vercel.json` define dos servicios: `web` (el build de Vite) y `api` (Flask). Las peticiones a `/api/*` van a Flask y el resto a React. Como el navegador solo ve un origen, no hace falta abrir CORS. En local pasa lo mismo: el proxy de Vite reenvía `/api` a Flask (`vite.config.js`).
- **Migraciones en cada despliegue.** El build de la API ejecuta `flask db upgrade` y `flask seed-tags`, así que el esquema de la base de datos siempre va con el código.
- **Fotos fuera del servidor.** En Vercel el disco de la función no se conserva entre peticiones, así que las fotos se suben a Vercel Blob y en la base de datos solo se guarda su URL (`backend/api/storage.py`).

## Entornos

| Entorno | Cuándo se despliega | Base de datos | Secretos |
| --- | --- | --- | --- |
| Local | `npm run start` + `pipenv run start` | Postgres local o SQLite | `.env`, a partir de `.env.example` |
| Preview | Cada pull request (Vercel) | Rama de Neon distinta de la de producción | Propios del entorno preview |
| Producción | Al fusionar en `main` | Rama `main` de Neon | Propios del entorno de producción |

- Preview y producción tienen su propia `DATABASE_URL` y su propio `JWT_SECRET_KEY` en Vercel. Un token emitido en un preview no sirve en producción.
- En producción, si falta una variable obligatoria (`DATABASE_URL`, `JWT_SECRET_KEY`), la app **no arranca** (`require_env` en `backend/app.py`). Es mejor fallar al desplegar que funcionar con un secreto por defecto, que además está en el repo público.

## Integración continua y tests

`.github/workflows/ci.yml` se ejecuta en cada pull request hacia `main` y en cada push a `main`:

- **Backend:** instala las dependencias con `pipenv install --deploy` (falla si `Pipfile.lock` no coincide con `Pipfile`), ejecuta `pytest` y revisa las dependencias con `pip-audit`.
- **Frontend:** `npm ci`, `npm run build` y `npm audit --audit-level=high`.
- El workflow tiene permisos de solo lectura sobre el repositorio.
- Un *ruleset* protege `main`: no se puede hacer push directo ni force-push, los cambios entran por pull request y los dos jobs anteriores tienen que pasar.

Hay **53 tests** de backend en `backend/tests/`, sobre todo de seguridad: control de acceso, validación de entrada, captcha simulado, caducidad de la sesión, subida de fotos y reglas del nombre de usuario.

```bash
cd backend
pipenv run pytest -q
```

## Seguridad

Cada medida está mapeada a una categoría del [OWASP Top 10:2025](https://owasp.org/Top10/2025/). Entre paréntesis, dónde está en el código.

### A01 · Control de acceso roto (Broken Access Control)

- **La autorización se comprueba en el servidor.** `DELETE /api/notes/<id>` devuelve **403** si la nota no es tuya, y lo mismo al editar o borrar comentarios ajenos (`routes.py`). El front oculta el botón de borrar, pero eso es solo comodidad: hay tests para 401, 403 y 200.
- **El anonimato se filtra en el servidor.** Una nota anónima nunca devuelve su autor. El perfil público (`GET /api/users/<usuario>`) solo incluye las notas no anónimas, y ese filtro se hace en la consulta. Si lo hiciera React, cualquiera podría leer la respuesta de la API y saber quién escribió la nota.
- **`is_owner` solo con token.** Las listas dicen si una nota es tuya únicamente si mandas tu token, así que un visitante no puede deducir el autor de una nota anónima.
- **Sin emails en las respuestas públicas.** Se eliminó `GET /api/users`, que era público y devolvía el email de todos los usuarios, y `User.serialize()` ya no incluye el email.
- **El panel de administración (`/admin`) solo existe en local.** No tiene login, así que no se registra en producción (`app.py`).

### A02 · Configuración de seguridad incorrecta (Security Misconfiguration)

- **Headers de seguridad** en todas las respuestas (`vercel.json`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (contra el clickjacking), `Referrer-Policy` y `Permissions-Policy` (sin cámara, micrófono, ubicación ni pagos).
- **Content Security Policy en modo `Report-Only`.** La política ya está escrita, con una lista de orígenes permitidos para scripts, estilos, fuentes, imágenes e iframes. Pero **todavía no bloquea nada**: el navegador solo avisa en la consola. El siguiente paso es pasarla a `Content-Security-Policy` cuando confirme que no rompe nada.
- **CORS cerrado por defecto.** Front y API comparten dominio, así que no se permite ningún otro origen. Si hiciera falta, se añadiría con `FRONTEND_URL`, nunca con `*`.
- **Secretos obligatorios en producción**, sin valores por defecto (ver [Entornos](#entornos)).

### A03 · Fallos en la cadena de suministro (Software Supply Chain Failures)

- `pip-audit` y `npm audit` en cada pull request. Si hay una vulnerabilidad conocida, el PR no se puede fusionar.
- Dependencias fijadas con `Pipfile.lock` y `package-lock.json`, e instaladas con `pipenv --deploy` y `npm ci`.

### A04 · Fallos criptográficos (Cryptographic Failures)

- Contraseñas guardadas con **bcrypt**, nunca en texto plano.
- JWT firmados con un secreto distinto en cada entorno.
- **Backups cifrados:** un workflow diario (`.github/workflows/backup-db.yml`) hace `pg_dump` de la base de datos, comprueba que se restaura en un Postgres temporal, lo cifra con GPG (AES-256) y lo guarda como artifact 7 días. Como el repo es público, sin cifrar cualquiera podría descargar emails y hashes. Detalles en [docs/BACKUPS.md](docs/BACKUPS.md).

### A05 · Inyección (Injection)

- Todas las consultas pasan por el ORM de SQLAlchemy, que usa parámetros en vez de concatenar texto en el SQL.
- **Validación de entrada** en el servidor: tipos, campos obligatorios y longitud máxima de cada campo (`clean_text` y `MAX_LEN` en `routes.py`), y de 1 a 5 etiquetas existentes.
- React escapa el texto al pintarlo, así que una nota con `<script>` se muestra como texto.

### A06 · Diseño inseguro (Insecure Design)

- **Límite de intentos** en el login y el registro: una regla del firewall de Vercel permite 10 peticiones por minuto y por IP a `/api/token` y `/api/user`. Se hace en el firewall porque en serverless un contador en memoria no sirve: cada petición puede caer en una instancia distinta.
- **Captcha (Cloudflare Turnstile) en el registro**, verificado en Flask con la API `siteverify`. Comprobarlo solo en el navegador no serviría, porque un bot llama a la API directamente.
- Límites de tamaño: 3 MB por petición y 2 MB por foto. La foto se acepta solo si sus primeros bytes son los de un PNG o un JPEG, sin fiarse de la extensión.
- Si el mismo usuario publica la misma nota dos veces en menos de 2 minutos, la API responde **409** (evita los duplicados por doble clic).

### A07 · Fallos de autenticación (Authentication Failures)

- El login responde **el mismo mensaje** si el email no existe o si la contraseña es incorrecta, para no revelar qué emails están registrados.
- La sesión (JWT) caduca en 1 hora. El front detecta el código `token_expired`, cierra la sesión y lleva al login con un aviso.
- Contraseña de 8 caracteres como mínimo y 128 como máximo (para no gastar CPU hasheando textos enormes).
- El login con Google verifica el token de Google en el servidor.
- **Nombre de usuario único sin distinguir mayúsculas**, garantizado por un índice único sobre `lower(username)` en la base de datos (migración `7b1e2c4d9f10`). Así `Diego` y `diego` no pueden ser dos cuentas distintas, ni siquiera si llegan dos peticiones a la vez.

### A08 · Fallos de integridad del software o de los datos (Software or Data Integrity Failures)

- El CI instala exactamente las versiones del lockfile y falla si el lockfile no coincide.
- Cada backup se restaura de prueba y se compara con el original antes de guardarlo.

### A09 · Fallos de registro y alertas (Security Logging & Alerting Failures)

- Los errores inesperados se registran con su traza completa (`current_app.logger.exception`) en los logs de Vercel.
- **Pendiente:** no hay alertas automáticas. Ver [Limitaciones conocidas](#limitaciones-conocidas).

### A10 · Manejo incorrecto de condiciones excepcionales (Mishandling of Exceptional Conditions)

- Los errores 500 devuelven un mensaje genérico. El detalle va al log, nunca al navegador.
- Si falla una escritura, se hace `rollback` de la transacción.
- **Falla cerrado:** si falta la clave del captcha en producción, el registro responde 503 en vez de dejar pasar a los bots.
- Al cambiar la foto, la anterior se borra después de guardar la nueva, para que el usuario nunca se quede sin foto si algo falla a mitad.

### Limitaciones conocidas

Lo que todavía no está resuelto, para ser transparente:

- La **CSP está en modo `Report-Only`**: avisa pero no bloquea.
- El **token JWT se guarda en `localStorage`**. Si alguien consiguiera ejecutar JavaScript en la página (XSS), podría leerlo. La alternativa es una cookie `HttpOnly`, que necesita protección CSRF.
- **No hay alertas** ante errores o picos de intentos fallidos.
- No hay escaneo automático de código (por ejemplo CodeQL) ni actualizaciones automáticas de dependencias.
- Los tests son de backend. Todavía no hay tests de punta a punta en el navegador.

## Cómo ejecutarlo en local

Requisitos: Python 3.13, Pipenv y Node.js 20 o superior. PostgreSQL es opcional: con `FLASK_DEBUG=1` y sin `DATABASE_URL` en el `.env`, la API usa SQLite.

1. Clona el repositorio y crea `.env` a partir de `.env.example`.
2. Backend, desde `backend/`:

   ```bash
   pipenv install --dev
   pipenv run upgrade   # aplica las migraciones
   pipenv run start     # API en http://localhost:3001
   ```

3. Frontend, desde la raíz, en otra terminal:

   ```bash
   npm install
   npm run start        # http://localhost:3000, con /api reenviado a Flask
   ```

Para el captcha en local, Cloudflare tiene claves de prueba que siempre pasan; están en `.env.example`.

## Mi aporte

**En el proyecto original (equipo de 4):**

- **Comentarios (CRUD completo):** endpoints en Flask e integración en React.
- **Votos like / dislike:** modelo `Votes`, migración, endpoints y botones.
- **Ordenación de notas** por más votadas, más comentadas y más recientes.
- **Perfil de usuario** con las notas guardadas.
- **Estilos** de las vistas de Inicio y Detalle de nota.

**En Noted v2 (en solitario):** el despliegue en Vercel con Neon y Vercel Blob, la seguridad descrita arriba, el CI, los backups, los tests y el rediseño con Tailwind CSS.

## Equipo del proyecto original

- Diego Amorin
- Diego Undreiner
- Eduardo Fereda
- Paulo Maracara
