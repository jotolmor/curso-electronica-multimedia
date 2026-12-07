# API del curso

Node.js 24.7 o posterior (Argon2id de `node:crypto`), Fastify 5 y MySQL 8 o MariaDB 10.11. Especificación: `docs/FASE-3.md`.

```powershell
npm run db:crear       # aplica las migraciones de db/migraciones
npm run db:lecciones   # pone la tabla lessons igual que las lecciones del sitio
npm run api            # API en http://127.0.0.1:3000/api/v1, se reinicia al cambiar el código
```

## Configuración (`.env`, que git ignora)

| Variable | Para qué | Por defecto |
|---|---|---|
| `NODE_ENV` | `production` en el servidor: la API no arranca si falta algo (ver debajo) | — |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Base de datos (ver `db/README.md`) | XAMPP local |
| `API_PUERTO`, `API_HOST` | Dónde escucha | `3000`, `127.0.0.1` |
| `API_ORIGENES` | Orígenes del sitio, separados por comas: CORS y comprobación de `Origin`. En producción es obligatorio y solo `https://` | `http://localhost:5173,http://127.0.0.1:5173` |
| `API_URL_SITIO` | Dirección del sitio, para los enlaces de los correos | `http://localhost:5173` |
| `API_COOKIE_SEGURA` | `1`: la cookie solo viaja por HTTPS | `1` con `NODE_ENV=production` |
| `API_PROXY` | Número de proxies de confianza: `1` detrás de Nginx, que debe poner `proxy_set_header X-Forwarded-For $remote_addr;` (no `$proxy_add_x_forwarded_for`, que deja al cliente elegir su IP) | — |
| `MAIL` | `brevo`, `archivo` (deja los correos en `apps/api/buzon/`) | `archivo`; `brevo` en producción |
| `BREVO_API_KEY`, `MAIL_REMITENTE`, `MAIL_NOMBRE` | Envío con Brevo | — |
| `API_LOG` | `0` para no escribir el registro de peticiones | — |

Con `NODE_ENV=production` la API se niega a arrancar si `API_ORIGENES` falta o no es `https://`, si `API_URL_SITIO` falta o no es una dirección `https://` pública, si `MAIL` no es `brevo`, si falta `BREVO_API_KEY`, si la cookie no es segura o si falta `API_PROXY`.

## Rutas (`/api/v1`)

| Ruta | Acceso |
|---|---|
| `GET /salud` | Público |
| `POST /auth/register` (`email`, `password`, `nombre`, `idioma`, `edad: true`) | Público. Responde 202 siempre; el enlace de verificación va por correo |
| `POST /auth/verify` (`token`, `password`) · `POST /auth/verify/resend` (`email`) | Público. Verificar pide la contraseña elegida al registrarse (si no, quien registrara el correo de otro se quedaría con la cuenta) y abre sesión |
| `GET /auth/session` | Público. El perfil con la sesión abierta, o `{ "usuario": null }` (sin error 401): el sitio la pregunta al cargar |
| `POST /auth/login` · `POST /auth/logout` | Público. Una cuenta sin verificar recibe el mismo 401 `credenciales_incorrectas` aunque la contraseña sea buena; entonces se envía otro enlace |
| `POST /auth/password/forgot` (`email`) · `POST /auth/password/reset` (`token`, `password`) | Público. Cierra todas las sesiones y no abre ninguna: devuelve `{ email }` para el formulario de acceso |
| `GET /me` · `PATCH /me` (`nombre`, `idioma`, `contrasenaActual`, `contrasenaNueva`; cambiar la contraseña cierra las demás sesiones y renueva el token de esta) · `DELETE /me` (`contrasena`) · `GET /me/export` · `GET /me/sessions` · `DELETE /me/sessions/:id` | Sesión |
| `GET /progress` · `PUT /progress/lessons/:slug` (`completada`) · `POST /progress/import` (`lecciones`) | Sesión |
| `GET /catalog` (lecciones y placas publicadas) · `GET /boards/:slug` (documento de la versión publicada, tal como se subió; cabecera `x-version`) | Público. Una placa en borrador o retirada da 404 |
| `POST /attempts` (`placa`, `version`, `averia`, `diagnostico`) · `GET /attempts?board=` | Sesión. Solo la versión publicada de una placa publicada (si no, 404). Si acertó lo decide la API con ese documento. Se conservan los últimos 500 por cuenta y placa |
| `GET /admin/boards` · `POST /admin/boards` (`documento`: el texto JSON, hasta 2 MB; `nota`) · `GET /admin/boards/:slug/versions` · `GET /admin/boards/:slug/versions/:version` · `POST /admin/boards/:slug/publish` (`version`) · `PATCH /admin/boards/:slug` (`estado`, `planMinimo`) | Administrador (`node tools/admin.mjs <correo>` da el rol a una cuenta con el correo confirmado). Una placa que no valida da 400 `placa_no_valida` con `detalles` |

- Errores: `{ "error": { "codigo": "…", "mensaje": "…" } }` (algunos, con `detalles`). El sitio traduce por el código.
- Lo que no es `GET` necesita `Origin` de `API_ORIGENES` y cuerpo JSON (no se admite `text/plain`).
- Un campo que no está en el esquema de la ruta es un error 400.
- Límites, en memoria (un solo proceso):
  - Peticiones por IP: `register` 5 por hora; `verify` y `password/reset` 20 cada 15 minutos; `verify/resend` y `password/forgot` 5 por hora; `login` 10 por minuto; `PATCH /me` 20 y `DELETE /me` y `GET /me/export` 10 cada 15 minutos; `POST /attempts` 120 y `POST /admin/boards` 30 por minuto.
  - Fallos de acceso: 5 por correo e IP (en IPv6, por red /64) y 50 por correo cada 15 minutos. 5 por enlace de verificación y 5 de la contraseña actual por cuenta en el perfil. Se cuentan antes de comprobar.
  - 3 correos por dirección y hora. Sin cupo, se responde igual y los enlaces ya enviados siguen valiendo.
- El nombre de una placa en el catálogo es el de la versión publicada.
- Los permisos (sesión y rol) se comprueban antes de leer el cuerpo.
- Los correos salen sin esperar respuesta (un fallo de Brevo queda en el registro): así el tiempo de respuesta no dice si una cuenta existe.
- Las sesiones caducan a los 30 días sin uso y a los 90 de abrirse; las de un administrador, a las 12 horas sin uso y a los 7 días de abrirse (`LIFETIMES` en `src/lib/sessions.js`).
- El registro de peticiones guarda método, ruta y respuesta; ni IP ni cabeceras.

## Código

- `src/app.js`: `buildApp(config, { db, mailer })`, sin abrir puertos. `src/server.js` la arranca.
- `src/routes/`: `auth`, `me`, `progress`, `boards` (catálogo, placas e intentos) y `admin`. El usuario siempre sale de la sesión (`requireUser`), nunca de la petición.
- `src/lib/`: contraseñas y tokens (`secrets.js`), sesiones, correo y limpieza.
- `tools/limpieza.mjs`: sesiones caducadas, enlaces usados o caducados y cuentas sin verificar de más de 7 días. En producción, una vez al día.

## Pruebas

`node --test apps/api/test/` (también dentro de `npm test`). Cada archivo usa su propia base, `curso_pruebas_api_<nombre>`, que crea y borra, y el correo en memoria. Sin servidor de base de datos se omiten; con `DB_EXIGIR=1`, como en GitHub Actions, fallan.
