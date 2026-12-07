# Fase 3: cuentas y progreso

Especificación para Claude Code. Lee antes `CLAUDE.md`, `docs/PLAN.md` y `db/README.md`.

Se crea la API (Node.js y MySQL) con cuentas opcionales, el progreso guardado en el servidor, las placas servidas desde la base de datos con su panel de administración, y los textos legales. Sin cuenta, el curso sigue funcionando entero como hoy.

## Puerta de salida

1. `npm test` pasa también con la API: cuentas, sesiones, perfil, progreso, placas y administración, contra MariaDB en local y MySQL 8 en GitHub Actions.
2. Sin cuenta y sin API (copia estática, `curso/index.html`, artefacto de Claude), el curso funciona igual que al final de la fase 2: mismas lecturas, mismo aspecto, mismas lecciones.
3. Con cuenta: el progreso del navegador se importa al registrarse o entrar, y desde entonces se guarda en el servidor y aparece en cualquier otro equipo.
4. Desde el perfil se descargan todos los datos de la cuenta y se borra la cuenta, con todo lo suyo.
5. Las placas publicadas se sirven desde la base de datos; una placa se retira al instante desde el panel, sin desplegar nada.
6. Cada usuario solo lee y escribe lo suyo, y las rutas de administración exigen el rol de administrador. Hay pruebas que lo intentan.
7. Aviso legal, política de privacidad y registro de actividades de tratamiento escritos, en español e inglés, y **revisados por un profesional**. Hasta esa revisión, la fase no está terminada.

## Decisiones

- **Dónde.** `apps/api/` (paquete `@curso/api`), en el mismo repositorio. En producción, `https://api.cursoelectronicamultimedia.com/api/v1`; el sitio, en `www`. Son el mismo sitio a efectos de cookies (mismo dominio registrable), así que la cookie de sesión viaja con `SameSite=Lax`. En `npm run dev`, Vite pasa `/api` a la API local.
- **Node 24 o posterior** para la API: trae Argon2id en `node:crypto` y no hace falta ningún módulo nativo. GitHub Actions pasa a Node 24.
- **Fastify 5**: valida cada entrada con un esquema JSON (ajv, el mismo que el validador de placas) y prueba las rutas sin abrir puertos (`inject`). Límite de peticiones con `@fastify/rate-limit`, en memoria (un solo proceso en PM2).
- **Contraseñas**: Argon2id con los parámetros mínimos de OWASP (19 MiB, 2 pasadas, 1 hilo), guardadas en formato PHC. Mínimo 10 caracteres, sin más reglas de composición.
- **Sesiones**: un token aleatorio de 32 bytes en una cookie `HttpOnly`, `Secure` (salvo en local), `SameSite=Lax`, `Path=/api`. En la base solo va su SHA-256. Caducan a los 30 días sin uso y a los 90 de abrirse (las de administrador, a las 12 horas y a los 7 días). Se guarda el navegador (de su `User-Agent`, resumido) para listarlas en el perfil; la IP no se guarda.
- **Peticiones que cambian algo**: solo con cuerpo JSON y con `Origin` de la lista permitida (`API_ORIGENES`). Con `SameSite=Lax`, eso basta contra CSRF.
- **Sin enumerar cuentas**: registrarse con un correo que ya existe y pedir el cambio de contraseña responden igual que con uno nuevo; el aviso va por correo. El acceso da el mismo error con un correo que no existe que con una contraseña mala.
- **Verificación del correo**: registrarse envía un enlace (7 días) y hasta abrirlo no se puede entrar; abrirlo, con la contraseña elegida al registrarse, abre la sesión. Así nadie crea cuentas con el correo de otro, y el registro responde igual exista o no el correo. Las cuentas sin verificar en 7 días se borran solas.
- **Edad**: casilla obligatoria «Tengo 14 años o más» (artículo 7 de la LOPDGDD). Se guarda cuándo se aceptó, y qué versión de la política de privacidad. No se pide la fecha de nacimiento.
- **Datos mínimos**: correo, contraseña, nombre visible (opcional) e idioma. Nada más.
- **Correo**: Brevo por su API HTTP (`BREVO_API_KEY` en `.env`). En local y en las pruebas, `MAIL=archivo` deja cada correo en `apps/api/buzon/`, que git ignora. Textos de los correos en español e inglés, según el idioma de la cuenta.
- **Cambios de la base**: migraciones numeradas en `db/migraciones/NNN-nombre.sql`, aplicadas en orden y apuntadas en la tabla `schema_migrations`. `npm run db:crear` aplica las que falten. `db/schema.sql` pasa a ser la migración 001.
- **Progreso**: la unión gana. Al importar, una lección completada en el navegador o en el servidor queda completada. Desmarcar una lección con la sesión abierta la desmarca en el servidor. Al entrar en una cuenta que ya existe, la unión solo se hace si se acepta (ver el paso 7).
- **Sin API**: si la API no responde, el sitio oculta la cuenta y guarda el progreso en el navegador, como hasta ahora. Nunca hace falta registrarse para estudiar.

## Pasos

### 0. API y migraciones

Hecho.

- `apps/api/`: Fastify, configuración desde `.env` (`API_PUERTO`, `API_ORIGENES`, `API_URL_SITIO`, `MAIL`, `BREVO_API_KEY` y las `DB_*`), errores siempre como `{ error: { codigo, mensaje } }`, `GET /api/v1/salud`.
- Migraciones: `db/migraciones/001-placas.sql` (las tablas de hoy) y `002-cuentas.sql`: `users`, `sessions`, `email_tokens`, `lessons`, `lesson_progress`, `fault_attempts`, `plans` (con «gratuito») y `subscriptions` (reservada). `tools/db.test.mjs` pasa con ellas.
- Pruebas de la API en `apps/api/test/`, con `inject` y la base `curso_pruebas`; se omiten sin servidor, salvo con `DB_EXIGIR=1`.

### 1. Cuentas y sesiones

Hecho (falta probar el envío real con Brevo, que necesita la clave).

- `POST /auth/register`, `/auth/verify`, `/auth/verify/resend`, `/auth/login`, `/auth/logout`, `/auth/password/forgot` y `/auth/password/reset`.
- Límite por IP en estas rutas, y por correo en el acceso y en el cambio de contraseña.
- Los enlaces de los correos (verificar, cambiar la contraseña) llevan un token de un solo uso, guardado como hash en `email_tokens`: 7 días para verificar, 1 hora para cambiar la contraseña. Cambiarla cierra todas las sesiones.
- Tarea de limpieza (`tools/limpieza.mjs`, diaria en producción): sesiones caducadas, tokens usados o caducados y cuentas sin verificar de más de 7 días.

### 2. Perfil y derechos

Hecho.

- `GET`, `PATCH` y `DELETE /me` (nombre visible, idioma, cambio de contraseña con la actual; borrar pide la contraseña). `GET /me/export`: un JSON con todo lo que hay de la cuenta. `GET /me/sessions` y `DELETE /me/sessions/:id`.
- Borrar la cuenta borra en el acto todo lo suyo (sesiones, tokens, progreso, intentos).

### 3. Progreso

Hecho.

- `GET /progress`, `PUT /progress/lessons/:slug` y `POST /progress/import`.
- `lessons` se rellena desde las lecciones del repositorio (`npm run db:lecciones`); un `slug` que no está en `lessons` es un error, salvo al importar, que lo ignora (el navegador puede guardar lecciones de versiones anteriores).

### 4. Sitio: cuenta y progreso

Hecho.

- Sección «Cuenta» en el sitio, en español e inglés: registro, acceso, contraseña olvidada, verificación, perfil con descarga y borrado. Sin dependencias nuevas.
- El progreso se importa al entrar y se guarda en el servidor; sin sesión o sin API, como hasta ahora.
- Pruebas en navegador con la API y la base de pruebas. Las pruebas de las fases 1 y 2 no cambian: se pasan sin API.
- Cómo quedó: la dirección de la API sale de `VITE_API_URL` al construir (en `npm run dev`, `/api/v1`). Sin ella, el sitio no hace ninguna petición; con ella, pregunta `GET /auth/session` al cargar y, si no responde, no muestra la cuenta. Al entrar (acceso, verificación o contraseña nueva) se importa el progreso del navegador; con la sesión ya abierta, al cargar manda lo guardado en la cuenta. Al salir o borrar la cuenta, el progreso del navegador se queda. En la fase 4, Cloudflare Pages construye con `VITE_API_URL=https://api.cursoelectronicamultimedia.com/api/v1`.
- El enlace a la política de privacidad en el registro llegó con el paso 6.

### 5. Placas desde la base de datos y panel de administración

Hecho.

- `GET /catalog` (lecciones y placas publicadas) y `GET /boards/:slug` (documento de la versión publicada; una placa retirada o en borrador no existe para el público).
- Administración: `POST /admin/boards` (subir), `GET /admin/boards/:slug/versions`, `POST /admin/boards/:slug/publish` y `PATCH /admin/boards/:slug` (estado, plan mínimo). Un panel, `apps/web/admin/`, sin enlace desde el curso.
- La práctica 18 carga las placas reales de la API. El texto de su práctica entra en el documento de la placa como datos (sin HTML), con su campo en el esquema.
- `POST /attempts` y `GET /attempts?board=`: cada diagnóstico de una avería en el laboratorio, con sesión.
- Las pruebas de lecturas y de aspecto de las placas privadas siguen pasando, ahora también con la placa servida por la API.
- Cómo quedó: el campo `practice` (título y bloques paragraph, table, warning, tip, lab y sources; enlaces solo https) lo pinta `apps/web/src/lib/practice.js`, sin HTML. La introducción general de la práctica («Cómo se añade una placa», el proceso con Claude) no era de ninguna placa y ya no se muestra. `GET /admin/boards` y `GET /admin/boards/:slug/versions/:version` se añadieron para el panel. Los intentos los manda el sitio al pulsar «Reparar la avería» (`onRepair` del motor), en cualquier laboratorio cuya placa esté publicada en la base; si acertó lo decide la API (el componente que el alumno tenía extraído o en la punta roja es el de la avería).

### 6. Textos legales

Hecho, a falta de los datos del titular y de la revisión profesional.

- Aviso legal (LSSI), política de privacidad (RGPD y LOPDGDD) y nota de cookies (solo la de sesión, técnica: sin banner), en español e inglés, enlazados en el pie del sitio y en el registro.
- Registro de actividades de tratamiento en `docs/legal/`.
- Los datos del titular (nombre, NIF, dirección, correo de contacto) quedan como `[pendiente: …]` hasta que el autor los dé. **Los revisa un profesional antes de abrir** (puerta 7).
- Cómo quedó: los textos son fragmentos en `apps/web/src/legal/es/` y `en/` que `vite.config.js` inserta en `legal/*.html` y `en/legal/*.html`; entran en el inventario de traducciones. Prueba: `apps/web/test/legal.test.mjs`. Los pendientes y las dudas para el profesional están en `docs/legal/README.md`; las tipografías las sirve el sitio (`apps/web/src/fonts.css`), sin Google Fonts. Antes de abrir, además: programar `tools/limpieza.mjs` a diario (la política cuenta con ella).

### 7. Revisión de seguridad y cierre

Hecho. Revisión final de la API, del sitio y del repositorio, sin hallazgos críticos; lo corregido tiene prueba (`apps/api/test/seguridad.test.mjs` y las de `board-schema`).

Queda para la fase 4, al desplegar:

- Nginx: `API_PROXY=1` y `X-Forwarded-For $remote_addr` (con el proxy de Cloudflare, además `real_ip`); puerto de la API cerrado al exterior; `client_max_body_size` algo por encima de 2 MB solo en la subida de placas; TLS y HSTS.
- Un solo proceso en PM2 (los límites viven en memoria) y `NODE_ENV=production`.
- MySQL sin acceso externo, con un usuario para la API sin permisos de esquema y otro para las migraciones.
- `tools/limpieza.mjs` a diario, rotación y plazo de los registros y copias cifradas (y reflejarlo en la política de privacidad).
- Brevo: envío real, SPF, DKIM y DMARC, sin seguimiento de enlaces.
- Cloudflare Pages: `_headers` con CSP (`frame-ancestors 'none'`), probada antes como solo informe; los scripts en línea necesitan su hash. Sin analítica ni funciones que inyecten scripts.

Decidido (2026-12-07):

- Tras restablecer la contraseña no se abre sesión sola (como aconseja OWASP): se cierran todas y el sitio muestra el acceso con el correo ya puesto.
- Al entrar, si el navegador tiene lecciones completadas que la cuenta no tiene, se pregunta si se añaden (en un equipo compartido pueden ser de otra persona). Al confirmar una cuenta nueva no se pregunta: el progreso del navegador pasa a ella.
- Las sesiones de administrador caducan a las 12 horas sin uso y a los 7 días de abrirse (`LIFETIMES` en `apps/api/src/lib/sessions.js`).

- Revisión de las rutas: que nadie lea ni cambie lo de otro, entradas validadas, errores sin detalles internos, sin claves en el repositorio.
- `README.md`, `CLAUDE.md`, `db/README.md` y `apps/api/README.md` al día.

## Qué no hacer en esta fase

- No desplegar nada (fase 4): ni Hetzner, ni Cloudflare, ni el dominio.
- No añadir pagos, planes de pago ni contenido protegido. `plans` y `subscriptions` solo se crean.
- No añadir analítica ni cookies que no sean la de sesión.
- No guardar la IP ni datos que no estén en «Datos mínimos».
- No subir al repositorio la placa Samsung en ningún formato, claves, ni el buzón de correos de prueba.
- No cambiar las lecturas grabadas ni el aspecto de las placas.
