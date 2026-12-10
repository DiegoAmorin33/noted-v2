# Backups de la base de datos

Noted v2 guarda sus datos en Postgres (Neon). Un workflow de GitHub Actions
([`.github/workflows/backup-db.yml`](../.github/workflows/backup-db.yml)) saca una
copia cada día a las 03:00 UTC.

## Cómo funciona

1. **Detecta la versión del servidor** y instala `pg_dump` de esa misma versión mayor.
   `pg_dump` se niega a volcar un servidor más nuevo que él, y la documentación de
   PostgreSQL no garantiza cargar un volcado en un servidor más antiguo. Detectarla en
   cada ejecución evita tocar el workflow si Neon sube de versión.
2. **Vuelca la base de datos** con `pg_dump -Fc` (formato custom, comprimido) por una
   conexión **directa**. Neon desaconseja `pg_dump` a través del pooler.
3. **Prueba la restauración** en un Postgres temporal (Docker) y compara el número de
   tablas con el original. Un backup que nunca se ha restaurado no está probado.
4. **Cifra la copia** con GPG (AES-256, contraseña simétrica) y borra la versión sin cifrar.
5. **La sube como artifact** de la ejecución, con **retención de 7 días**.

### Por qué cifrado y por qué un artifact

El repositorio es **público**. GitHub permite descargar los artifacts a cualquier
persona con sesión iniciada y acceso de lectura, y en un repo público eso es cualquiera.
El volcado contiene emails y hashes de contraseñas, así que:

- **Nunca** se hace commit del backup (quedaría en el historial de git para siempre).
- El artifact va **cifrado**: sin la contraseña, el archivo no sirve de nada.
- **Retención corta** (7 días): guardar menos datos durante menos tiempo reduce el
  impacto de una filtración (minimización de datos).
- La cadena de conexión y la contraseña viven en **GitHub Secrets**, nunca en el código.
  GitHub las oculta en los logs.

Relación con OWASP Top 10:2025: evita fallos criptográficos (datos sensibles sin
cifrar) y la exposición de secretos en el repositorio.

## Configuración (una sola vez)

### 1. Copiar la cadena de conexión directa de Neon

1. Entra en la consola de Neon y abre el proyecto de Noted.
2. Pulsa **Connect**.
3. Elige la rama de producción y la base de datos.
4. **Desactiva "Connection pooling"**. El host NO debe contener `-pooler`.
5. Copia la cadena completa (`postgresql://usuario:contraseña@host/neondb?sslmode=require`).

### 2. Generar la contraseña de cifrado

En una terminal (Git Bash en Windows, o macOS/Linux):

```bash
openssl rand -base64 32
```

**Guárdala en tu gestor de contraseñas.** Si la pierdes, ningún backup se podrá abrir.

### 3. Crear los dos secrets en GitHub

1. En el repositorio, ve a **Settings → Secrets and variables → Actions**.
2. Pulsa **New repository secret** y crea:

| Nombre | Valor |
| --- | --- |
| `NEON_BACKUP_DATABASE_URL` | la cadena directa del paso 1 |
| `BACKUP_PASSPHRASE` | la contraseña del paso 2 |

### 4. Probarlo

1. Pestaña **Actions → Backup de la base de datos → Run workflow**.
2. Cuando termine en verde, el backup aparece abajo del todo, en **Artifacts**.

> Nota: en repos públicos, GitHub desactiva los workflows programados si el
> repositorio pasa 60 días sin actividad. Si eso ocurre, actívalo de nuevo desde la
> pestaña Actions.

## Restaurar un backup

Necesitas `gpg` y las herramientas de PostgreSQL (`pg_restore`) de la misma versión
mayor que el backup. La versión aparece en el log del paso "Volcado con pg_dump".

### 1. Descargar y descifrar

Descarga el artifact desde la ejecución en Actions (viene en un `.zip`) y descomprímelo.

```bash
gpg -d -o noted.dump noted-AAAA-MM-DD.dump.gpg
# Te pedirá la contraseña (BACKUP_PASSPHRASE)
```

### 2. Restaurar en una rama nueva de Neon (recomendado)

Restaurar en una **rama nueva** no toca producción: puedes comprobar los datos antes
de cambiar nada.

1. En Neon, crea una rama nueva y copia su cadena de conexión directa.
2. Restaura:

```bash
pg_restore --no-owner --no-acl --clean --if-exists -d "CADENA_DE_LA_RAMA" noted.dump
```

- `--no-owner --no-acl`: no intenta recrear dueños ni permisos de la base original.
- `--clean --if-exists`: borra las tablas existentes antes de crearlas de nuevo.

3. Revisa los datos. Si todo está bien, apunta `DATABASE_URL` de Vercel a esa rama
   (o restaura igual en la rama de producción).

### Probarlo en local

```bash
createdb noted_restore
pg_restore --no-owner --no-acl -d noted_restore noted.dump
psql noted_restore -c '\dt'
```

Después de restaurar, **borra el `.dump` descifrado**: contiene datos personales.
