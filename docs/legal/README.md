# Textos legales: notas para quien los revise

Borradores sin revisión profesional (puerta 7 de `docs/FASE-3.md`). Textos del sitio en `apps/web/src/legal/es/`; registro de actividades en `registro-actividades.md`.

## Datos pendientes

| `[pendiente: …]` | Dónde |
|---|---|
| nombre y apellidos o razón social | aviso legal, privacidad, registro |
| NIF | aviso legal, privacidad, registro |
| dirección postal | aviso legal, privacidad, registro |
| correo de contacto | aviso legal (dos veces), privacidad (dos veces), registro |
| inscripción en un registro público, si la hay; si no, quitar la línea | aviso legal |
| plazos de las copias de seguridad y de los registros del servidor web | privacidad |
| confirmar la garantía que aplica cada proveedor | privacidad, registro |
| plazo de las copias de seguridad | registro |
| plazo de los registros | registro |
| proveedor del buzón de contacto | registro |
| según el proveedor del buzón (transferencias) | registro |
| plazo de conservación de las solicitudes | registro |

## Dudas que decidir

1. **Tipografías.** El sitio las sirve él mismo (`apps/web/src/fonts.css`), sin peticiones a Google. Solo `curso/index.html` las sigue cargando de Google Fonts (ver el punto 2).
2. **three.js por CDN** en `curso/index.html` (cdnjs y jsDelivr), además de Google Fonts; el sitio construido lo lleva todo incluido. Decidir si esa copia se publica; si no, quitar el párrafo de la privacidad.
3. **Base jurídica.** Cuenta: art. 6.1.b. Se han añadido 6.1.f (seguridad y servir el sitio) y 6.1.c (derechos). Confirmar, y si hace falta documentar la ponderación del interés legítimo.
4. **Contrato.** No hay unas condiciones del servicio separadas ni casilla de aceptación; el 6.1.b se apoya en el registro y el aviso legal. Decidir si hacen falta, y la capacidad para contratar de los menores de 14 a 17 años.
5. **Política de privacidad en el registro.** Se guarda `privacy_version`, así que el formulario debe enlazarla antes de enviar (art. 13). No hay mecanismo para avisar de cambios (la política promete avisar de los importantes).
6. **Contratos de encargo (art. 28)** con Hetzner, Brevo y Cloudflare: aceptarlos y comprobar ubicación y subencargados.
7. **Registros del servidor.** Nginx guarda la IP por defecto, y la fase 3 dice no guardarla: decidir si se desactiva o se rota, y completar el plazo. Los registros de errores de la API podrían incluir datos de la petición.
8. **Cloudflare** puede poner cookies técnicas propias según cómo se configure (protección contra bots, analítica). Comprobar al desplegar (fase 4) y no activar la analítica.
9. **Almacenamiento local.** Confirmar que `curso-elec` y `curso-elec-idioma` quedan exentos del art. 22.2 LSSI.
10. **Plazo de las sesiones.** Se declara un máximo de 120 días para borrar el registro: la limpieza solo mira `expires_at`, no el límite de 90 días. Si se corrige el código, cambiar el texto a 90.
11. **Cambio de correo.** No se puede desde la cuenta; se ofrece por contacto, y hay que tener un procedimiento para verificar la identidad.
12. **Responsabilidad y marcas.** Revisar la cláusula de exención, la advertencia de seguridad, la retirada de contenidos, el uso de marcas y las licencias de las simulaciones servidas fuera del repositorio.
13. **LSSI.** Si el titular es persona física y no hay actividad económica, confirmar qué datos del art. 10 son exigibles (con el pago previsto lo serán).
14. **Delegado y evaluación de impacto.** Se considera que no hacen falta. Confirmar, teniendo en cuenta que puede haber usuarios menores.
15. **Inglés.** La traducción debe salir del texto español ya revisado.

## Al cambiar la política

Actualizar la fecha del texto y `PRIVACY_VERSION` en `apps/api/src/config.js` a la vez.

## Donaciones (Ko-fi)

Revisar antes de activar el botón: fiscalidad de las donaciones recibidas, si cambian las obligaciones del artículo 10 de la LSSI, base jurídica y plazos de la actividad de tratamiento, y que ningún texto las presente como deducibles.
