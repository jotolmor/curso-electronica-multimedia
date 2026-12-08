# Curso de Electrónica Multimedia

Contexto del proyecto para Claude. Léelo antes de trabajar aquí.

## Qué es

Curso interactivo de electrónica y reparación, de básico a avanzado, con laboratorios de placas en 2D y 3D (pistas de cobre, sentido de la corriente, multímetro de dos puntas con modo diodo y pitido, extracción de componentes, una avería por componente, ficha de avería y parte de reparación).

- Dominio previsto: www.cursoelectronicamultimedia.com
- Idiomas: español e inglés.
- Repositorio: público.
- El curso es y seguirá siendo gratuito; se pedirá una donación voluntaria para mantener el proyecto al día. No habrá pago, suscripciones ni contenido protegido (decidido el 2026-12-07).

## Estado actual

- Fase 1 terminada. Repositorio público: https://github.com/jotolmor/curso-electronica-multimedia (código MIT en `LICENSE`, textos CC BY-NC-SA 4.0 en `LICENSE-TEXTOS.md`), con GitHub Actions.
- Fase 2 en curso (`docs/FASE-2.md`): hechos el esquema y el validador (`packages/board-schema/`) y el lenguaje de expresiones (`packages/board-engine/src/expr.js`). `createLab` solo acepta documentos JSON (`packages/board-engine/src/document.js`). Las cuatro placas están en JSON: lineal, transistor y conmutada en `apps/web/src/boards/*.json`; la Samsung en `apps/web/src/placas-reales/samsung-bn44-00604/placa.json` (publicada desde el 2026-12-08; antes en `private-boards/`). Ya no queda ninguna placa en JavaScript, y el motor no contiene nombres de ninguna placa. Base de datos hecha (`db/`, `db/README.md`): `npm run db:crear`, `tools/board-upload.mjs` y `tools/board-download.mjs`, con credenciales en `.env`. Local: MariaDB de XAMPP; GitHub Actions: MySQL 8.4. Inglés hecho (paso 5), sin revisar: `node tools/traducciones.mjs` da el estado; sitio inglés en `apps/web/en/index.html` y lecciones en `apps/web/src/lessons/en/`. Paso 6: `bulk` activado en la Samsung (condensador principal que conserva la carga). Fase 2 terminada salvo la revisión humana del inglés.
- Fase 3 en curso (`docs/FASE-3.md`): hechos los pasos 0 a 5, la API (`apps/api/`, Fastify, Node 24.7+ por Argon2id de `node:crypto`) con cuentas, verificación del correo, sesiones, perfil, descarga y borrado de datos y progreso. Migraciones en `db/migraciones/` (`npm run db:crear`), lecciones en la base con `npm run db:lecciones`. Código de base compartido en `packages/db` (`@curso/db`). Paso 4: la cuenta en el sitio (`apps/web/src/lib/account.js`, vista `#cuenta`, y `api.js`); solo aparece si el sitio se construye con `VITE_API_URL` (en `npm run dev`, `/api/v1`, que Vite pasa a la API local) y la API responde, así que `npm run build` y las copias estáticas siguen sin cuenta. Su prueba en navegador es `apps/web/test/cuenta.test.mjs`. Paso 5: `GET /catalog`, `GET /boards/:slug`, intentos (`/attempts`) y administración (`/admin/boards…`, rol «administrador», que da `node tools/admin.mjs <correo>`); panel en `apps/web/admin/` (sin enlace desde el curso); la práctica 18 pinta cada placa real desde su documento (`apps/web/src/lib/practice.js`, `src/sims/placas-reales.js`), sea de la API o de `private-boards`. Prueba en navegador: `apps/web/test/placas-api.test.mjs` (con placas privadas, también sus lecturas y su aspecto servidas por la API). Paso 6 (textos legales y registro de actividades): retirados del sitio y del repositorio el 2026-12-08 por decisión del autor (siguen en el historial de git, antes del commit «Quitar los textos legales»). Si algún día se activan las cuentas, hay que recuperarlos y completarlos: el formulario de registro (`account.js`) enlaza a `legal/privacidad.html` y la API guarda `PRIVACY_VERSION`. Paso 7: revisión de seguridad hecha; lo que queda para el despliegue y lo pendiente de decidir, en `docs/FASE-3.md`. Para las pruebas de la base en local hay que arrancar MariaDB de XAMPP (`C:/xampp/mysql/bin/mysqld.exe --defaults-file=C:/xampp/mysql/bin/my.ini --standalone`).
- Fase 4 en curso (`docs/FASE-4.md`): el dominio no está registrado y se prueba en local con `npm run local` (`--red` para un móvil de la misma wifi). Hechos la PWA (`apps/web/src/lib/sw.js`; nunca guarda `/api`), los ajustes de móvil (solo en `@media` y eventos táctiles) y `deploy/`. Falta: prueba en un móvil real, Firefox y Safari.
- Publicación en GitHub Pages (decidido el 2026-12-07): `.github/workflows/pages.yml` publica `apps/web/dist` cuando pasan las pruebas de `main`, en `jotolmor.github.io/curso-electronica-multimedia/` (se activa una vez en Settings → Pages → Source: GitHub Actions). El sitio se construye con rutas relativas (`base: './'`), así que funciona en una subcarpeta o en la raíz de un dominio. Pages no deja poner cabeceras: la CSP va en una `<meta>` de cada página, que `vite.config.js` calcula al construir con el hash de cada script en línea; `public/_headers` solo lleva lo que una `<meta>` no puede (para `npm run local` o Cloudflare). Sin `VITE_API_URL` no se construye el panel (`admin/`). La API, la base, el panel y `deploy/` quedan aparcados, sin publicar.
- `packages/board-engine/`: motor de laboratorios, `createLab(root, placa)`. API, formato de las placas y módulos en su `README.md`. Las placas públicas están en `apps/web/src/boards/`.
- `apps/web/`: sitio Vite. `npm run dev` lo abre y `npm run build` lo construye.
  - `src/lessons/es/NN-id.html`: una lección por archivo; su traducción, con el mismo nombre, en `src/lessons/en/`. `vite.config.js` las inserta en `index.html` por orden de número. Al añadir una hay que enlazarla también en el índice (`nav`) de `index.html`. Los cuestionarios están en `cuestionarios.js`, en la misma carpeta.
  - `src/sims/`: un módulo por simulador. `index.js` dice a qué lección pertenece cada uno; arrancan la primera vez que se abre su lección. Los que usan three.js (`LABS`) se descargan entonces, y la sección lleva `aria-busy` mientras tanto.
  - `src/lib/`: navegación, progreso (`localStorage`, clave `curso-elec`), cuestionarios, arranque de los simuladores e idioma (`i18n.js`: `t('texto español')` con `src/i18n/en.json`; el idioma lo da `<html lang>`).
  - Textos nuevos del código: siempre en español dentro de `t('…')` (en el motor, `c.t('…')`), y su inglés en el `en.json` que toque. Después de traducir o cambiar el español: `node tools/traducciones.mjs --sellar RUTA`.
- `npm run api`: API en desarrollo; configuración y rutas en `apps/api/README.md`. Los correos, en local, se quedan en `apps/api/buzon/` (fuera de git).
- `npm test` (unos 5 minutos; 13 si hay placas privadas) construye el sitio, lo recorre en un navegador, compara las lecciones y los simuladores, el aspecto de las placas píxel a píxel con `curso/index.html` y todas sus lecturas con las grabadas en `packages/board-engine/test/fixtures/`. No regrabes esas lecturas para que una prueba pase: son la referencia de toda la fase. Solo se regraban cuando el motor cambia a propósito lo que se lee (`--desde apps/web/dist --sobrescribir`), en un commit aparte que diga qué cambia; así se hizo con la continuidad y el signo de la tensión (`docs/CORRECCIONES.md`).
- `tools/record-readings.mjs` graba o compara lecturas manejando la página desde fuera (reloj simulado, WebGL simulado). Si cambian los textos de los botones o el dibujo del multímetro 2D, hay que adaptarlo.
- `private-boards/` (fuera de git, solo en el equipo del autor): `original/index.html` es la referencia completa con las cuatro placas (`original/placa-samsung-fase1.js`, la Samsung en JavaScript de la fase 1, solo como consulta). De ella sale la versión pública. Cada placa real tiene su carpeta con `placa.json` (con su inglés y, en el campo `practice`, el texto de su práctica 18 como datos), `grabacion.json` (dónde se monta; en `aspectoDistinto`, las situaciones que la prueba de aspecto no compara, con el motivo; y en `referenciaSin`, los campos que la página original no tenía) y `fixtures/lecturas.json`, las lecturas de la página original. Si hay `referenciaSin`, esas lecturas y el aspecto se comparan con `private-boards/sitio-referencia` (la placa sin esos campos) y la placa completa tiene sus propias lecturas en `fixtures/lecturas-actuales.json`, grabadas del sitio con `node tools/record-readings.mjs "<placa> (actual)"`. La Samsung tiene `referenciaSin: ["bulk"]`. El estado de sus traducciones va en `private-boards/traducciones.json`. La Samsung tiene una excepción de aspecto: en la avería c9 el parpadeo de la retroiluminación va con el tiempo del motor y no con el reloj de la página.
- Placas reales publicadas (decidido el 2026-12-08, empezando por la Samsung): `apps/web/src/placas-reales/<placa>/` con `placa.json`, `grabacion.json` y `lecturas.json` (sus lecturas completas, grabadas del sitio; `npm test` las compara con `dist`). Van siempre en el sitio. Para editar la Samsung, se edita esa copia; la de `private-boards/` ya no se usa como placa (si existen las dos, manda la publicada), solo para comparar con la página original (`fixtures/lecturas.json`, `sitio-referencia`). Regrabar sus lecturas: `node tools/record-readings.mjs --desde apps/web/dist --sobrescribir "samsung-bn44-00604 (actual)"`, con las mismas reglas que las demás.
- `npm run dev` incluye las placas privadas si existen. `npm run build` nunca las incluye (sí las publicadas): `apps/web/dist` es lo que se publica. `npm run build:privado` deja en `private-boards/sitio` el sitio con ellas, y en `private-boards/sitio-referencia` el de referencia; no se publican.
- Con placas privadas en el equipo, `npm test` también comprueba sus lecturas, su aspecto y que `dist` no las lleve.
- `curso/index.html`: versión pública, sin la placa Samsung, en una sola página (unos 200 KB). Se abre directamente en el navegador. Carga three.js r128 y OrbitControls desde CDN.
- Publicado también como artefacto de Claude: https://claude.ai/artifact/3tivCqL8Yo9NkFizpX8nC2
- Plan de arquitectura (documento de Claude): https://claude.ai/artifact/JbP7UzVfG5opXJofdw7HL7
- Probado en Chrome de escritorio sin errores de consola. Correcciones y defectos conocidos en `docs/CORRECCIONES.md`.
- `tools/check-private.mjs` impide que las placas privadas entren en git; el contenido de `apps/web/src/placas-reales/` puede llevar sus términos (la Samsung se publicó a propósito), pero rutas y mensajes de commit se siguen comprobando. En cada clon del autor: `git config core.hooksPath tools/hooks`. Pruebas: `node --test tools/check-private.test.mjs`.
- GitHub Actions (`.github/workflows/pruebas.yml`): en cada push a `main` y cada pull request instala, pasa `check-private --exigir-lista` con el secreto `PRIVATE_TERMS` sobre todo el historial, `npm test` y `npm run build`. En pull requests desde forks solo comprueba las rutas. Si falla, guarda `capturas/` como artefacto.

## Estructura de la página original (`private-boards/original/index.html`; la pública es igual, sin `SAM`)

- Lecciones 00 a 18 como `<section class="mod" id="...">`, navegación por `#hash`.
- Motor común de laboratorio: función `Lab(config)`. Placas que lo usan: `LIN` (fuente lineal 5 V), `TR` (LED con transistor), `SAM` (Samsung BN44-00604).
- La fuente conmutada de la lección 01 (Seguridad) tiene código propio, fuera del motor común (`T4`). En el sitio nuevo ya usa el motor: `apps/web/src/boards/conmutada.json`.
- Ayudas compartidas: `netFlow` (corriente en 3D por las pistas), `cu3` (pistas de cobre 3D), `meter2d` (multímetro en la vista 2D), `padsOf` / `padRead` (puntos de soldadura como puntos de medida), `dconv` y `beep` (modo diodo y pitido), `fShow` / `fFixed` (ficha de avería y parte de reparación), `pan3` (mover la placa 3D).

## Decisiones tomadas

- Frontend estático con Vite, sin framework pesado, publicado en GitHub Pages (decidido el 2026-12-07). Sin cuentas: el progreso se guarda en el navegador.
- Aparcado (hecho y probado, sin desplegar): API Node.js + MySQL en un VPS de Hetzner (UE) con PM2 y Nginx, correo con Brevo, Cloudflare Pages.
- Las placas se suben desde un panel de administración y se guardan en MySQL como documentos JSON versionados (tablas `boards` y `board_versions`). (Aparcado: desde el 2026-12-08 la Samsung va en el repositorio, en `apps/web/src/placas-reales/`.)
- Las lecciones van en el repositorio, en español e inglés.
- Sin textos legales ni registro de actividades en el sitio (decidido el 2026-12-08).
- Cuenta opcional: sin cuenta, el progreso se guarda en el navegador y se importa al registrarse. Edad mínima para registrarse: 14 años.

## Plan por fases

1. Separar el motor: proyecto Vite, motor como librería, fuente conmutada al motor común, pruebas que comparen lecturas antes y después.
2. Placas como datos: esquema JSON (con textos es/en), migrar las 4 placas, subida y validación en la base de datos.
3. Cuentas y progreso: API Node.js y MySQL, registro y acceso, progreso sincronizado, textos legales (RGPD, LOPDGDD, LSSI).
4. Lanzamiento: GitHub Pages, app instalable (PWA), pruebas en móvil. (Antes: Cloudflare Pages y Hetzner.)

Después: donaciones voluntarias por GitHub Sponsors (decidido el 2026-12-08; antes Ko-fi). La dirección va en `apps/web/donaciones.json` (vacía, no sale el botón) y en `.github/FUNDING.yml` (botón «Sponsor» del repositorio), por enlace externo, sin scripts de terceros ni ventajas para quien dona. Las tablas `plans` y `subscriptions` quedan sin usar.

- Placa Samsung BN44-00604: se publica tal cual y debe acercarse lo máximo posible a la placa real. Nunca se publica el PDF ni una copia del esquema, solo la simulación. Está en el repositorio público y en GitHub Pages (decidido el 2026-12-08); si hubiera una reclamación, se retira borrando su carpeta y publicando otra vez, y sigue en el historial de git.
- Traducción al inglés: la hace Claude en las sesiones de trabajo, sin API de traducción ni cuenta externa, respetando el glosario `i18n/glosario.csv`. Las traducciones se guardan en archivos por idioma, cada una con la huella del texto español del que sale y si está revisada; las pruebas avisan si el español cambia y la traducción se queda atrás. Se revisan antes de publicarse; no se traduce al vuelo. (Antes estaba decidido Google Cloud Translation; se cambió el 2026-12-06.)
- La placa Samsung se completa a partir de esquemas, nunca de fotos.

- Primario y realimentación de la placa Samsung: se quedan reconstruidos y marcados como tal (no hay esquema completo público). No se buscan más esquemas de esta placa.
- Los esquemas se introducen solo cuando haga falta añadir placas de otros modelos y marcas.

## Reglas del proyecto

- Todo lo que se diseñe para una placa se aplica a todas las placas del curso, incluidas las mejoras nuevas.
- Interfaz y textos en español (y en inglés cuando exista la traducción).
- Nunca subir al repositorio público esquemas descargados ni claves. Placas de equipos reales, solo las que el autor decida publicar (`apps/web/src/placas-reales/`).
