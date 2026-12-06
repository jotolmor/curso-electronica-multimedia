# Base de datos

Placas guardadas como documentos JSON versionados. Funciona en MariaDB 10.11 (XAMPP, en local) y en MySQL 8 (producción y GitHub Actions).

- `schema.sql`: tablas `boards` (una fila por placa: nombre, plan mínimo, estado, versión publicada) y `board_versions` (cada versión: documento, hash, quién la subió, cuándo y por qué).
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
node tools/board-upload.mjs apps/web/src/boards/lineal.json --nota "qué cambia"
node tools/board-download.mjs lineal --version 1
```

- `db:crear` crea la base y las tablas que falten; se puede repetir.
- `board-upload` valida el documento y lo guarda como versión nueva. Si su contenido es igual que el de la última versión (sin contar el orden de las claves ni los espacios), no guarda nada.
- `board-download` escribe el documento de la versión pedida, o de la última, tal como se subió.

Las pruebas (`tools/db.test.mjs`) usan una base aparte, `curso_pruebas`, que crean y borran. Si el servidor no está en marcha se omiten; en GitHub Actions (`DB_EXIGIR=1`) fallan.

Las placas de equipos reales se suben solo a la base local o a la de producción, nunca a la de las pruebas.
