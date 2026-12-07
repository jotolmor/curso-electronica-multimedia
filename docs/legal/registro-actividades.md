# Registro de actividades de tratamiento (art. 30 RGPD)

Borrador pendiente de revisión profesional. Fecha: 2026-12-07. Política de privacidad asociada: versión 2026-12-07.

## Responsable

- Nombre o razón social: [pendiente: nombre y apellidos o razón social]
- NIF: [pendiente: NIF]
- Domicilio: [pendiente: dirección postal]
- Contacto: [pendiente: correo de contacto]
- Delegado de protección de datos: no designado.
- Representante y corresponsables: no hay.

## 1. Cuentas, progreso y correos de la cuenta

| Apartado | Contenido |
|---|---|
| Fines | Registro y acceso, verificación del correo, cambio de contraseña, guardar y sincronizar el progreso y los intentos, administrar placas (rol administrador) |
| Base jurídica | Art. 6.1.b RGPD. Edad mínima de 14 años (art. 7 LOPDGDD) |
| Interesados | Personas que crean una cuenta (14 años o más), incluidos administradores |
| Datos | Correo, hash Argon2id de la contraseña, nombre visible (opcional), idioma, rol; fechas de alta, cambio, verificación y confirmación de edad; versión de la política; lecciones completadas y fechas; intentos (placa, versión, avería, componente, acierto, fecha); sesiones (navegador y sistema resumidos, fechas, hash del token); enlaces por correo (tipo, fechas, hash del token) |
| Categorías especiales | Ninguna |
| Destinatarios | Hetzner (servidor, encargado), Brevo (correo, encargado) |
| Transferencias internacionales | No previstas. Revisar subencargados de Brevo |
| Plazos de supresión | Cuenta y sus datos: hasta que se borra (borrado inmediato en cascada). Sin verificar: 7 días (limpieza diaria). Sesiones: caducan a los 30 días sin uso o 90 desde su apertura; la fila se elimina como máximo a los 120 días. Enlaces: 7 días o 1 hora; usados o caducados se eliminan en la limpieza diaria. Copias de seguridad: [pendiente: plazo de las copias de seguridad] |

## 2. Servir el sitio y protegerlo

| Apartado | Contenido |
|---|---|
| Fines | Servir las páginas, limitar abusos, diagnosticar errores |
| Base jurídica | Art. 6.1.f RGPD |
| Interesados | Visitantes y usuarios |
| Datos | IP y datos técnicos de la petición. La API usa la IP y el correo en memoria para limitar intentos y no guarda la IP en la base; su registro anota método, ruta, respuesta y errores |
| Destinatarios | Cloudflare (sitio, encargado), Hetzner (API, encargado) |
| Transferencias internacionales | Posibles con Cloudflare. Garantía: [pendiente: confirmar la garantía que aplica cada proveedor] |
| Plazos de supresión | Memoria de la API: como máximo alrededor de una hora de ventana, o hasta reiniciar el proceso. Registros del servidor web y de la API: [pendiente: plazo de los registros] |

## 3. Solicitudes de derechos y contacto

| Apartado | Contenido |
|---|---|
| Fines | Responder consultas, ejercicio de derechos y reclamaciones sobre contenidos |
| Base jurídica | Art. 6.1.c RGPD (derechos); art. 6.1.f (consultas y reclamaciones) |
| Interesados | Quien escribe |
| Datos | Correo, nombre si lo da y contenido del mensaje |
| Destinatarios | [pendiente: proveedor del buzón de contacto] |
| Transferencias internacionales | [pendiente: según el proveedor del buzón] |
| Plazos de supresión | [pendiente: plazo, por ejemplo 3 años para acreditar la atención de derechos] |

## Medidas de seguridad (art. 32 RGPD)

- HTTPS; cookie de sesión `HttpOnly`, `Secure` en producción y `SameSite=Lax`.
- Contraseñas con Argon2id; de los tokens solo se guarda el SHA-256.
- Comprobación del origen y solo JSON en las peticiones que cambian algo; entradas validadas.
- Límites de intentos y de peticiones; respuestas que no revelan si un correo tiene cuenta.
- Cada usuario accede solo a lo suyo; administración restringida por rol.
- Errores sin detalles internos; claves fuera del repositorio.
- Pendiente de desplegar (fase 4): tarea diaria `tools/limpieza.mjs`, cifrado y plazo de las copias de seguridad, rotación de registros, acceso al servidor y procedimiento de brechas (arts. 33 y 34).

## Donaciones voluntarias (al activar el botón de Ko-fi)

| Apartado | Contenido |
|---|---|
| Fines | Gestionar las donaciones y cumplir obligaciones contables y fiscales |
| Base jurídica | [pendiente: base jurídica de las donaciones] |
| Interesados | Quien dona |
| Datos | Los que comunique Ko-fi o el proveedor de pago: nombre, correo, mensaje e importe |
| Destinatarios | Ko-fi y el proveedor de pago, como responsables propios; Administración, por obligación legal |
| Transferencias internacionales | [pendiente: según Ko-fi y el proveedor de pago] |
| Plazos de supresión | [pendiente: plazo contable y fiscal] |
