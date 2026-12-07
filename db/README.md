# Base de datos

Placas guardadas como documentos JSON versionados, y cuentas, sesiones y progreso de la API (`apps/api`). Funciona en MariaDB 10.11 (XAMPP, en local) y en MySQL 8 (producción y GitHub Actions).

- `migraciones/NNN-nombre.sql`: los cambios de la base, en orden. Cada una se aplica una sola vez y queda apuntada en la tabla `schema_migrations`. Una migración ya aplicada no se cambia nunca: los cambios van en una nueva.
  - `001-placas.sql`: `boards` (una fila por placa: nombre, plan mínimo, estado, versión publicada) y `board_versions` (cada versión: documento, hash, quién la subió, cuándo y por qué).
  - `002-cuentas.sql`: `users`, `sessions`, `email_tokens`, `lessons`, `lesson_progress`, `fault_attempts`, `plans` (solo «gratuito») y `subscriptions` (reservada para el pago).
- Las fechas van en UTC: cada conexión fija `time_zone = '+00:00'`.
- El documento va en `LONGTEXT` con `CHECK (json_valid(...))`, no en una columna `JSON`: MySQL 8 reordena las claves y reescribe los números al guardar JSON, y el documento tiene que salir tal como entró.

## Uso

Las credenciales van en `.env`, en la raíz del proyecto, que git ignora:

```
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=curso_electronica
```

```powershell
npm run db:crear
npm run db:lecciones
node tools/board-upload.mjs apps/web/src/boards/lineal.json --nota "qué cambia"
node tools/board-download.mjs lineal --version 1
```

- `db:crear` crea la base y aplica las migraciones que falten; se puede repetir. Una base de la fase 2, sin `schema_migrations`, se pone al día sin perder nada.
- `db:lecciones` pone la tabla `lessons` igual que las lecciones de `apps/web/src/lessons` (el progreso solo admite lecciones que estén en ella).
- `board-upload` valida el documento y lo guarda como versión nueva. Si su contenido es igual que el de la última versión (sin contar el orden de las claves ni los espacios), no guarda nada.
- `board-download` escribe el documento de la versión pedida, o de la última, tal como se subió.

Las pruebas usan bases aparte, que crean y borran: `curso_pruebas` (`tools/db.test.mjs`) y `curso_pruebas_api_*` (`apps/api/test`). Si el servidor no está en marcha se omiten; en GitHub Actions (`DB_EXIGIR=1`) fallan.

Las placas de equipos reales se suben solo a la base local o a la de producción, nunca a la de las pruebas.
