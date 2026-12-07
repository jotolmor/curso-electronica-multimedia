# Plan del SaaS: Curso de Electrónica Multimedia

Copia en Markdown del plan aprobado (original: https://claude.ai/artifact/JbP7UzVfG5opXJofdw7HL7). Si ambos difieren, manda el documento original.

## Resumen

El curso pasa de una página única a un SaaS público y gratuito, con cuentas opcionales y progreso guardado en servidor, preparado para añadir el pago más adelante sin rehacerlo.

- Web: www.cursoelectronicamultimedia.com
- Idiomas: español e inglés.
- Repositorio: público en GitHub.
- Backend: Node.js + MySQL.

## Objetivos de la primera versión

- Todo el contenido gratuito: 18 lecciones, prácticas y laboratorios de placas.
- Cuenta opcional. Sin cuenta, el progreso se guarda en el navegador y se importa al registrarse.
- Funciona en ordenador, tableta y móvil; instalable como aplicación (PWA).
- Añadir una placa es subir su archivo JSON desde un panel de administración, sin tocar el motor.

Fuera de esta versión: pagos, certificados, clases en directo, editor visual de placas.

No puede pasar: registro obligatorio para estudiar; que una placa rompa las demás; publicar en el repositorio esquemas o placas de equipos reales; recoger datos personales innecesarios.

## Arquitectura

- Frontend estático (Vite, JavaScript sin framework pesado) en Cloudflare Pages.
- API Node.js en un VPS de Hetzner (UE) con PM2 detrás de Nginx y Let's Encrypt.
- MySQL en el mismo VPS al principio.
- Correo transaccional con Brevo (plan gratuito, 300 correos al día).
- Las lecciones se sirven como archivos estáticos; las placas las entrega la API desde MySQL.

## Formato de las placas

Cada placa es un documento JSON guardado en MySQL y validado con un esquema JSON. El motor no contiene nada propio de ninguna placa. Un documento contiene:

- Ficha: nombre, fabricante, variantes, fuentes y qué datos son reales o reconstruidos.
- Componentes: designador, nombre, función, propiedades, avería típica, zona (primario o secundario), forma 3D (de una biblioteca de formas) y posición.
- Pistas: puntos, anchura, tipo de señal, nudo eléctrico y puentes de hilo.
- Estados: tensión de cada nudo en funcionamiento normal y la condición que la activa (enchufado, orden de encendido, retroiluminación).
- Averías: componente, descripción, causas, nudos que cambian y su valor, lecturas en placa y extraído, reparación.
- Recorrido: orden de paso de la corriente.

Las tensiones se definen por nudo; las averías solo describen lo que cambia respecto a lo normal. Todos los textos van en español e inglés dentro del mismo documento.

## Modelo de datos (MySQL)

| Tabla | Campos clave |
| --- | --- |
| users | id, email único, hash de contraseña (Argon2id), nombre visible, idioma (es/en), alta, verificación de email, rol (alumno/administrador) |
| sessions | id, user_id, hash del token, caducidad, dispositivo |
| lessons | slug único, título es, título en, nivel, orden, versión publicada, plan mínimo |
| boards | id, slug único, nombre es, nombre en, plan mínimo, estado (borrador/publicada/retirada), versión publicada, autor |
| board_versions | id, board_id, número de versión, documento JSON, hash del contenido, subida por, fecha, nota |
| lesson_progress | user_id + lesson_slug (única), completada, fecha, respuestas |
| fault_attempts | id, user_id, board_id, versión de la placa, fault_id, medidas usadas, diagnóstico, acertado, reparado, fecha |
| plans | id, nombre, precio, intervalo, activo (solo «gratuito» por ahora) |
| subscriptions | id, user_id, plan_id, estado, id del proveedor de pago, inicio, fin (reservada) |

## API (`/api/v1`, JSON)

| Ruta | Acceso |
| --- | --- |
| POST /auth/register, /auth/login, /auth/logout, /auth/password/forgot, /auth/password/reset | Público / sesión |
| GET, PATCH, DELETE /me · GET /me/export | Sesión |
| GET /catalog | Público |
| GET /progress · PUT /progress/lessons/:slug · POST /progress/import | Sesión |
| POST /attempts · GET /attempts?board=:slug | Sesión |
| GET /boards/:slug?lang=es | Público |
| POST /admin/boards · GET /admin/boards/:slug/versions · POST /admin/boards/:slug/publish · PATCH /admin/boards/:slug | Administrador |

Reglas: validación de cada entrada con esquema; límite de peticiones por IP en rutas de acceso; cada usuario solo lee y escribe lo suyo (el id sale de la sesión); cookie de sesión segura; errores con código y mensaje.

## Privacidad (RGPD, LOPDGDD, LSSI)

- Edad mínima para registrarse: 14 años.
- Solo cookie de sesión (técnica, sin banner). Sin analítica de terceros.
- Descargar todos los datos y borrar la cuenta desde el perfil.
- Aviso legal, política de privacidad y registro de actividades de tratamiento, revisados por un profesional antes de abrir.
- Servidores y copias en la UE.

## Propiedad intelectual

- Placa Samsung BN44-00604: se publica tal cual en la web. Nunca el PDF ni una copia del esquema. No va al repositorio público: vive en la base de datos.
- Marcas solo como texto descriptivo, sin logotipos, con nota de no afiliación.
- Datos de foros con palabras propias y citando la fuente.
- Licencias: código MIT (`LICENSE`); textos de las lecciones CC BY-NC-SA 4.0 (`LICENSE-TEXTOS.md`).

## Traducción

La hace Claude en las sesiones de trabajo, con un glosario de términos de electrónica (`i18n/glosario.csv`), sin API de traducción ni coste aparte. Las traducciones se guardan en archivos y se revisan antes de publicar; no se traduce al vuelo.

## Costes

Unos 10 € al mes sin IVA: Hetzner CX23 (~6 €), copias (~1–2 €), dominio (~1 €). Cloudflare Pages, Brevo y la traducción en sus planes gratuitos.

## Fases

1. Separar el motor. Puerta: las placas miden igual que hoy. (Especificación: `docs/FASE-1.md`.)
2. Placas como datos. Puerta: una placa nueva se añade sin tocar el motor.
3. Cuentas y progreso. Puerta: privacidad y aviso legal revisados.
4. Lanzamiento. Puerta: abierto al público.

**Cambio (2026-12-07):** el curso será siempre gratuito, con donaciones voluntarias. Se descartan el pago con Stripe Billing y el contenido protegido, y con ellos lo que este plan prepara para el pago.
