# Curso de Electrónica Multimedia

Curso interactivo de electrónica y reparación, de básico a avanzado, con laboratorios de placas en 2D y 3D.

Web prevista: www.cursoelectronicamultimedia.com

## Probar el curso

Abre `curso/index.html` en Chrome, Edge o Firefox. Necesita conexión a internet para cargar three.js. Esta copia incluye las placas didácticas, no las de equipos reales.

## Probar en local (como en producción)

```sh
npm run local            # http://localhost:8080
npm run local -- --red   # además, desde un móvil en la misma wifi
```

Construye el sitio, prepara la base (MariaDB de XAMPP) y sirve sitio y API juntos, con cuentas, panel y las placas privadas si las hay. Detalles en `deploy/README.md`.

## Desarrollo

Necesita Node.js 24.7 o superior y Chrome, o el navegador de Playwright (`npx playwright install chromium`).

```sh
npm install
npm run dev     # sitio en desarrollo
npm run api     # API en desarrollo (ver apps/api/README.md)
npm run build   # sitio construido en apps/web/dist
npm run build:privado   # sitio con las placas privadas, en private-boards/ (no se publica)
npm run check-private   # comprueba que no hay placas privadas en git
npm test        # construye, recorre el sitio en los dos idiomas y compara las lecturas y el aspecto de las placas
```

En cada clon que tenga placas privadas, activa los ganchos que pasan esa comprobación antes de cada commit y cada push. Necesitan la lista de términos en `private-boards/check-terms.txt` (o en la variable `PRIVATE_TERMS`):

```sh
git config core.hooksPath tools/hooks
```

## Estado

`curso/index.html` es la versión original en una sola página y sirve de referencia. El sitio nuevo está en `apps/web`, en español y en inglés (`/en/`), y el motor de los laboratorios, en `packages/board-engine`.

- Las placas son documentos JSON (`apps/web/src/boards/`), con el formato y el validador de `packages/board-schema`.
- La base de datos está en `db/` (ver `db/README.md`), y la API de cuentas y progreso, en `apps/api` (ver su `README.md`).
- La cuenta es opcional y solo aparece si el sitio se construye con `VITE_API_URL` (la dirección de la API) y la API responde. Con `npm run api` y `npm run dev` a la vez, el sitio local la usa sola. Sin API, el progreso se guarda en el navegador, como siempre.
- El panel de administración de placas está en `/admin/`, sin enlace desde el curso. Necesita la API y una cuenta con rol de administrador (`node tools/admin.mjs <correo>`, con el correo ya confirmado).
- Las páginas legales (aviso legal, privacidad y cookies) están en `/legal/` y `/en/legal/`; sus textos, en `apps/web/src/legal/`.
- Las traducciones al inglés y su estado: `node tools/traducciones.mjs` y el glosario `i18n/glosario.csv`.

El plan para convertirla en un SaaS público (Node.js, MySQL, español e inglés) está en `CLAUDE.md`, `docs/PLAN.md` y `docs/FASE-3.md` (fase en curso).

## Licencia

- Código: MIT (`LICENSE`).
- Textos de las lecciones y cuestionarios: CC BY-NC-SA 4.0 (`LICENSE-TEXTOS.md`).
