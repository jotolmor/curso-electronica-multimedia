# Fase 1: separar el motor

Especificación para Claude Code. Lee antes `CLAUDE.md` y `docs/PLAN.md`.

## Objetivo

Convertir `curso/index.html` (una sola página de unos 240 KB) en un proyecto Vite con el motor de placas como librería independiente, con la fuente conmutada de la lección 01 migrada al motor común y con pruebas que garanticen que todas las placas miden exactamente igual que hoy.

Esta fase no lleva servidor, cuentas ni base de datos. Al terminarla, el curso debe verse y comportarse igual que la versión actual, pero con el código organizado.

## Puerta de salida (criterios de aceptación)

1. `npm test` pasa, y las pruebas de lecturas comparan cada placa contra las lecturas grabadas de la versión actual sin una sola diferencia.
2. `npm run build` genera el sitio, y la página construida carga sin errores en la consola.
3. Cada laboratorio (lección 01, práctica 16 con sus dos placas, práctica 18) se ha abierto en un navegador real con Playwright y tiene captura de pantalla de las vistas 3D y 2D.
4. La fuente conmutada de la lección 01 usa el motor común y conserva todas sus funciones propias.
5. Ni los archivos versionados ni el historial de git contienen la placa Samsung (ver «Placas privadas»), y existe un comprobador que lo revisa.
6. El repositorio público está creado en GitHub y el primer push se hace solo después de pasar el punto 5.

## Estado de partida

- `curso/index.html` es la única fuente y **contiene la placa Samsung entera** (configuración `SAM`, sus funciones auxiliares y el texto de la práctica 18). Tal como está, no puede entrar en git: ver el paso 0. **Nunca se ha probado en pantalla**: solo se comprobó la sintaxis del JavaScript. Es probable que haya errores visuales o de ejecución.
- Carga three.js r128 y `OrbitControls` (examples/js) desde CDN como variables globales.
- Motor común: función `Lab(config)`. Placas sobre él: `LIN` (fuente lineal 5 V), `TR` (LED con transistor), `SAM` (Samsung BN44-00604).
- La fuente conmutada de la lección 01 tiene código propio (función `T4` y su entorno), fuera de `Lab`.
- Ayudas compartidas: `netFlow`, `cu3`, `meter2d`, `wrapText`, `rrect`, `zoneAt`, `padsOf`, `padRead`, `dconv`, `beep`, `causesOf`, `fxCard`, `fDiff`, `fShow`, `fFixed`, `pan3`, `keys3`, `btns3`, `refLabel`, `numLabel`, `stepList`, `tipShow`, `tipHide`, `pick`, `hover`.
- Otras partes: navegación por `#hash` entre lecciones, cuestionarios (`QZ`), simuladores sencillos (Ohm, colores, divisor, RC, osciloscopio, LED, operacional, 555, puertas, bases), circuitos 2D animados (práctica 15), placa de inspección 3D (práctica 16, `T3`), taller de averías (práctica 17, `SC`) y progreso en `localStorage` (clave `curso-elec`).

## Pasos

### 0. Apartar la placa Samsung y probar la versión actual

El orden importa: lo que entra en un commit se queda en el historial aunque luego se borre. **No hagas ningún commit hasta terminar el punto 5.**

1. Crea `.gitignore` con `private-boards/` y después ejecuta `git init`.
2. Mueve `curso/index.html` a `private-boards/original/index.html`. Es la **referencia completa**, con las cuatro placas. Guarda además una copia intacta en `private-boards/original/index.sin-corregir.html`. `private-boards/` no estará en git, así que no tiene copia de seguridad: antes de seguir, pide al usuario que la copie en otro sitio privado.
3. Abre la referencia completa con Playwright, recorre todas las lecciones y anota los errores de consola y lo que se vea mal. Corrige solo los errores que impidan funcionar y explica cada corrección en `docs/CORRECCIONES.md`, sin datos de la placa Samsung.
4. Genera `curso/index.html`, la **referencia pública**: la misma página sin la placa Samsung. Quita `SAM`, sus funciones y datos auxiliares, su llamada a `Lab` y el contenido de la práctica 18, que pasa a mostrar «No hay placas reales disponibles en esta copia». Comprueba que se abre sin errores de consola y que las demás placas siguen funcionando.
5. Escribe `tools/check-private` (paso 6) y pásalo sobre los archivos preparados. Solo entonces haz el primer commit.

### 1. Repositorio y estructura

```
curso-electronica-multimedia/
  CLAUDE.md
  README.md
  docs/                      PLAN.md, FASE-1.md
  curso/index.html           referencia pública: versión original sin la placa Samsung
  apps/web/                  sitio Vite
    index.html
    src/main.js
    src/lessons/es/          una sección por lección (prepara la traducción)
    src/sims/                simuladores sencillos
    src/boards/              placas didácticas (lineal, transistor, conmutada)
  packages/board-engine/     motor de placas como librería
    src/
    test/
  tools/                     scripts (grabar lecturas, comprobador de privadas)
  private-boards/            ignorada por git
    original/                referencia completa, con la placa Samsung
    samsung-bn44-00604/      configuración, texto de la práctica 18 y fixtures/
    check-terms.txt          términos que busca el comprobador
```

- Monorepo con npm workspaces, Node 20 o superior, ES modules.
- `.gitignore`: `node_modules`, `dist`, `private-boards/`, `.env*`, capturas de prueba.
- three.js desde npm fijado a `0.128.0` (la misma versión que usa hoy, para no cambiar el comportamiento), con `OrbitControls` desde `three/examples/jsm/controls/OrbitControls.js`. Actualizar three.js queda fuera de esta fase.

### 2. Grabar las lecturas de referencia (antes de refactorizar)

Escribe `tools/record-readings` que, con Playwright sobre la referencia completa (`private-boards/original/index.html`), recorra cada placa y guarde las lecturas del multímetro. Las de las placas didácticas van a `packages/board-engine/test/fixtures/<placa>.json`; las de la Samsung, **solo** a `private-boards/samsung-bn44-00604/fixtures/`. Graba las lecturas para:

- cada estado de avería (incluido «sin avería»);
- cada modo (V continua, V alterna, continuidad, diodo);
- cada componente con la punta negra en automático, y cada punto de soldadura;
- las combinaciones de botones de cada placa (enchufado, POWER ON/OFF, BLU ON/OFF, orden de control);
- en la fuente conmutada, también con el condensador cargado y descargado.

Guarda el texto mostrado y si suena el pitido. Estas lecturas son la red de seguridad de toda la fase. Si leerlas de la interfaz es frágil, expón en la versión de referencia una función de prueba temporal que devuelva la lectura; no cambies nada más.

La prueba de lecturas de la Samsung se ejecuta solo si existe `private-boards/`; si no, aparece como omitida, nunca como superada. Para cumplir el criterio 1 hay que ejecutarla en el equipo que tiene la carpeta. El código de `tools/` y de las pruebas no puede nombrar componentes de la Samsung: los lee de su configuración.

### 3. Extraer el motor

- Mueve `Lab` y todas las ayudas compartidas a `packages/board-engine/src/`, en módulos con nombres claros (escena 3D, vista 2D, multímetro, medición, averías, recorrido, controles).
- La API pública del paquete: `createLab(rootElement, boardConfig, options)`, que devuelve `{ tick, destroy }`.
- Mantén las configuraciones de placa (`LIN`, `TR`) tal como están, con sus funciones. Convertirlas a JSON es la fase 2.
- El bucle de animación solo dibuja la placa visible (como hoy).

### 4. Migrar la fuente conmutada de la lección 01

Pásala a una configuración del motor común. Debe conservar todo lo que tiene hoy:

- carga y descarga del condensador principal con constante de tiempo, botón «Descargar condensador» y avisos de peligro;
- bloqueo de la medida en continuidad y diodo con red conectada o con el condensador cargado;
- masas separadas de primario y secundario y lectura flotante entre ellas;
- sus 15 averías, una por componente, con lecturas en placa, fuera de placa, ficha y parte de reparación;
- puentes J1 y J2, zona primaria marcada y barrera de aislamiento.

Lo que el motor no sepa hacer se añade al motor como capacidad opcional, nunca como excepción para esta placa. Regla del proyecto: **todo lo que se diseñe para una placa se aplica a todas las placas**.

### 5. Separar lecciones y simuladores

- Cada `<section class="mod">` pasa a su archivo en `apps/web/src/lessons/es/`, importado como texto. Sin cambiar el contenido.
- Cada simulador sencillo pasa a su módulo en `apps/web/src/sims/`, iniciado solo cuando su lección se muestra.
- Se conservan la navegación por `#hash`, los cuestionarios y el progreso en `localStorage` con la misma clave.

### 6. Placas privadas

- La configuración `SAM` (Samsung BN44-00604), sus funciones auxiliares, el texto de la práctica 18 y sus lecturas grabadas van a `private-boards/samsung-bn44-00604/`, que git ignora.
- El sitio la carga solo si existe; si no, la práctica 18 muestra «No hay placas reales disponibles en esta copia».
- El nombre del modelo (Samsung BN44-00604) sí puede aparecer en la documentación. Lo que no puede salir es el contenido: designadores, valores, lecturas, averías y textos de la práctica.

`tools/check-private` falla si se cumple cualquiera de estas condiciones:

- hay algún archivo de `private-boards/` versionado o preparado para commit;
- un archivo versionado o preparado contiene alguno de los términos privados;
- alguno de esos términos o rutas aparece en cualquier commit de cualquier rama o etiqueta, incluidos los mensajes;
- existe `private-boards/` y falta la lista de términos o está vacía.

La lista de términos (designadores y referencias propios de esa placa) vive en `private-boards/check-terms.txt`, nunca en el repositorio: ni en el script, ni en las pruebas, ni en la documentación. Usa solo términos que no aparezcan en las placas didácticas. Al encontrar uno, el comprobador indica archivo y línea, o commit, sin escribir el término, porque los registros de GitHub Actions son públicos.

Se ejecuta en tres sitios:

- **Hooks `pre-commit` y `pre-push`**, versionados en `tools/hooks` y activados con `git config core.hooksPath tools/hooks`. Son la barrera real, porque actúan antes de publicar.
- **`npm test`**. En una copia sin `private-boards/` ni lista, comprueba solo las rutas y avisa de que no ha buscado los términos.
- **GitHub Actions**, con la lista en el secreto `PRIVATE_TERMS` y el historial completo (`fetch-depth: 0`). Los pull requests desde forks no reciben secretos: ahí comprueba solo las rutas y lo avisa. Es una segunda red: cuando falla, el contenido ya está publicado.

Prueba el comprobador en un repositorio temporal con un término inventado. Debe fallar con el término en un archivo, en un commit antiguo cuyo archivo ya se borró y en un mensaje de commit.

Si se cuela contenido privado en un commit, no basta con borrarlo en el siguiente: para, no hagas push y avisa al usuario.

### 7. GitHub

- Crea el repositorio público `curso-electronica-multimedia` con `gh`, solo después de que `tools/check-private` pase con la lista de términos sobre todo el historial.
- Crea el secreto `PRIVATE_TERMS` antes del primer push. Enseña también al usuario la lista de archivos que se van a publicar y espera su visto bueno.
- GitHub Actions: instalar, `npm test`, `npm run build`.
- Sin licencia todavía: está pendiente de decidir (ver `docs/PLAN.md`). Pregunta antes de añadirla.

## Qué no hacer en esta fase

- No convertir las placas a JSON ni crear la base de datos (fase 2).
- No crear API, cuentas ni despliegue en Hetzner (fases 3 y 4).
- No traducir (se hará con Google Cloud Translation en la fase 2).
- No cambiar el diseño visual ni los textos de las lecciones.
- No actualizar three.js.
- No subir nunca la placa Samsung (tampoco sus lecturas, sus capturas ni la página original), esquemas descargados ni claves al repositorio.

## Al terminar

Entrega un resumen con: qué errores tenía la versión original y cómo se corrigieron, el resultado de las pruebas, las capturas de cada laboratorio (las de la Samsung, fuera del repositorio) y lo que haya quedado pendiente para la fase 2.
