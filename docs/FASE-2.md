# Fase 2: placas como datos

Cada placa pasa a ser un documento JSON validado con un esquema, sin código. El motor lo interpreta. Las placas se suben a la base de datos como versiones, y todos sus textos van en español e inglés.

## Puerta de salida

1. Las cuatro placas (lineal, transistor, conmutada y Samsung) son documentos JSON que pasan el validador. No queda ningún archivo `.js` de placa.
2. Dan exactamente las mismas lecturas que en la fase 1 (`packages/board-engine/test/fixtures/` y las de `private-boards/`) y el mismo aspecto, píxel a píxel. Las lecturas grabadas no se tocan.
3. El motor no contiene nada propio de ninguna placa: ni claves de componentes, ni textos, ni averías. **Una placa nueva se añade sin tocar el motor.**
4. Un documento nunca ejecuta código ni inserta HTML: el motor no usa `eval`, `new Function` ni `innerHTML` con texto de una placa.
5. `tools/board-upload.mjs` valida un documento y lo guarda como versión nueva en `boards` y `board_versions`. Probado en MariaDB local (XAMPP) y en MySQL 8 en GitHub Actions.
6. Todos los textos de las placas y de las lecciones tienen versión en inglés, revisada, y el sitio permite elegir idioma.

## Decisiones

- **Todo como datos.** El comportamiento se describe con un lenguaje de expresiones propio y limitado, que el motor analiza e interpreta. Las formas 3D se describen con piezas básicas y formas de biblioteca.
- **Base de datos.** Local: la de XAMPP (MariaDB 10.11). Producción: MySQL en Hetzner. El SQL tiene que funcionar en los dos; GitHub Actions lo prueba en MySQL 8. Las credenciales van en `.env`, que git ignora. Mientras no exista la API (fase 3), el sitio sigue leyendo las placas de archivos JSON.
- **Traducción.** Los textos llevan `es` y `en` desde el principio; mientras falte `en`, se muestra el español. La herramienta de traducción (Google Cloud Translation, edición Advanced, con glosario) se hace en el último paso y necesita una cuenta de Google Cloud con facturación y una clave fuera del repositorio. Los textos de la placa Samsung se envían a Google para traducirlos, nunca al repositorio.
- **Sin HTML en los documentos.** Lo que hoy es HTML (la línea de estado, por ejemplo) pasa a ser datos estructurados que el motor convierte en elementos.

## Formato del documento

Resumen; el detalle lo fija el esquema JSON (`packages/board-schema/board.schema.json`).

| Campo | Contenido |
|---|---|
| `schema`, `id`, `version` | Versión del formato, identificador de la placa (`lineal`, `samsung-bn44-00604`…) y número de versión |
| `ficha` | Nombre, fabricante, variantes, fuentes, y qué datos son reales y cuáles reconstruidos |
| `size`, `camera`, `meter`, `gnd` | Medidas y posiciones (lo que hoy son `W`, `D`, `camera`, `meter`, `gnd`) |
| `state`, `buttons` | Interruptores, su valor inicial y sus botones |
| `vars` | Valores con nombre calculados con expresiones (sustituye a funciones como `n(S)` del transistor) |
| `faultVars` | Lo que cada avería cambia en `vars` (sustituye a tablas como `EFFECT` de la conmutada) |
| `conditions` | Condiciones con nombre (`cd`), como expresiones |
| `parts` | Componentes: `k`, `ref`, textos, posición, huella, altura y `shape` |
| `nets`, `jumpers`, `pads` | Pistas, puentes y pastillas, como hoy |
| `readings` | Por componente y modo (`dc`, `ac`, `across`): reglas en orden, `{ when, show }`, con plantillas como `{v} V` |
| `in`, `out` | Lecturas sin tensión, en placa y extraído (ya son datos) |
| `faults` | Averías: componente, título, descripción |
| `isolation`, `bulk` | Primario aislado y condensador principal |
| `status` | Línea de estado: lista de `{ label, value }`, donde `value` elige un texto según condiciones |
| `effects` | Animación: qué propiedad de qué pieza 3D cambia y con qué expresión (lo que hoy es `anim` con `K.keep`) |
| `texts` | Textos propios que sustituyen a los del motor |

Todo texto es un objeto `{ "es": "...", "en": "..." }`.

### Lenguaje de expresiones

- Números, cadenas, `true` y `false`, variables (`plug`, `v`, `time`, `f` y las de `state` y `vars`), y nombres de `conditions`.
- Operadores: `+ - * / %`, comparaciones, `&& || !`, `?:` e `in` con listas (`f in ['f1', 'f7']`).
- Funciones: `min`, `max`, `round`, `abs` y `fixed(x, decimales)`. Nada más: ni acceso a propiedades, ni llamadas arbitrarias, ni asignaciones.
- Se analiza una vez al cargar la placa. Un error de sintaxis o un nombre desconocido es un error de validación, con la ruta del campo.

### Formas 3D

- Piezas básicas: `box`, `cyl`, `torus`, `sphere` y `dome`, con medidas, posición, rotación y material (`color`, `metal`, `opacity`, `emissive`…).
- Una pieza puede tener `id` para animarla desde `effects`, y `visibleWhen` para mostrarse solo con una condición (las manchas de quemado, los condensadores abombados).
- Formas de biblioteca con parámetros, en el motor: `resistor` (bandas), `led`, `block`, `electrolytic`, `to220`… Se añaden a la biblioteca solo cuando sirven a más de una placa; si no, la placa usa piezas básicas.

## Pasos

### 0. Esquema y validador

- Crea `packages/board-schema/` con el esquema JSON y `validate(doc)`, que devuelve los errores con su ruta. Usa `ajv`.
- El validador comprueba también lo que el esquema no puede: que las expresiones se analizan, que los nombres existen y que cada `k` citado está en `parts`.
- Pruebas con documentos mínimos, válidos y con errores.

### 1. Lenguaje de expresiones

- `packages/board-engine/src/expr.js`: analizador e intérprete, sin `eval`.
- Pruebas unitarias: precedencia, `in`, `?:`, errores con posición y que no se pueda llegar a nada fuera del lenguaje (`constructor`, `__proto__`…).

### 2. Motor que lee documentos

- `createLab(root, doc, { lang })` acepta el documento JSON. Mientras dura la migración, un adaptador interno sigue aceptando las placas `.js`, para migrar de una en una.
- Formas 3D a partir de `shape`; `effects` en lugar de `anim`; línea de estado sin HTML; textos según `lang`, con el español como respaldo.

### 3. Migrar las placas, de una en una

Orden: lineal, transistor, conmutada y Samsung. Por cada una:

1. Escribe el documento JSON. Las públicas van a `apps/web/src/boards/<id>.json`; la Samsung, a `private-boards/samsung-bn44-00604/placa.json`.
2. Pasa el validador.
3. Pasa las pruebas de lecturas y de aspecto sin tocar las grabaciones. Si una lectura cambia, el error está en el documento o en el motor, nunca en la grabación.
4. Borra el archivo `.js` de la placa.

Al terminar, quita el adaptador y comprueba la puerta 3: busca en `packages/board-engine/src` las claves y referencias de las cuatro placas.

### 4. Base de datos y subida

- `db/schema.sql`: tablas `boards` y `board_versions` del plan (`docs/PLAN.md`). El documento se guarda en `LONGTEXT` con `CHECK (json_valid(...))`: una columna `JSON` de MySQL 8 reordena las claves y reescribe los números, y el documento debe salir tal como entró (ver `db/README.md`).
- `tools/board-upload.mjs <placa.json> --nota "..."`: valida, calcula el hash, no sube nada si el hash coincide con la última versión y guarda la versión nueva. Lee las credenciales de `.env` (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) y nunca las escribe en pantalla.
- `tools/board-download.mjs <id> [--version n]`: devuelve el documento guardado, para comprobar que sale igual que entró.
- Pruebas: en local contra la base de XAMPP (si no está en marcha, se omiten); en GitHub Actions, contra un servicio de MySQL 8.
- La Samsung se sube solo a la base local. Nunca a la de las pruebas de GitHub.

### 5. Inglés

- Requiere la cuenta de Google Cloud. Sin ella, este paso espera y la fase no se cierra.
- `tools/translate.mjs`: traduce los campos `es` que no tengan `en`, y las lecciones a `apps/web/src/lessons/en/`, usando un glosario de electrónica (`tools/glosario.csv`). No sobrescribe una traducción revisada.
- Las traducciones se revisan antes de publicarse. Se marcan como revisadas en el propio documento o archivo.
- Selector de idioma en el sitio. Se guarda en `localStorage`, junto al progreso.

### 6. Documentación y cierre

- README del motor y del esquema, `CLAUDE.md` y `docs/CORRECCIONES.md`.
- Activa `bulk` en la Samsung (pendiente de la fase 1), con sus propias lecturas grabadas aparte de las de referencia.

## Qué no hacer en esta fase

- No crear la API, las cuentas ni el panel de administración (fase 3). La subida es una herramienta de línea de órdenes.
- No cambiar las lecturas grabadas ni el aspecto de las placas.
- No actualizar three.js.
- No subir al repositorio la placa Samsung en ningún formato, ni sus traducciones, ni volcados de la base de datos.
- No guardar claves ni contraseñas en el repositorio.
