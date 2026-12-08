# Fase 4: lanzamiento

Especificación para Claude Code. Lee antes `CLAUDE.md`, `docs/PLAN.md` y la lista «para la fase 4» del paso 7 de `docs/FASE-3.md`.

**Decisión (2026-12-07, más tarde):** el curso es gratuito y se publica en GitHub Pages, sin API ni cuentas: `.github/workflows/pages.yml` publica `apps/web/dist` cuando pasan las pruebas de `main`. Lo que sigue sobre Hetzner, Brevo, Cloudflare y la API queda aparcado.

**Decisión (2026-12-07):** el dominio todavía no está registrado. Primero se prueba entero en un servidor local en el equipo del autor (`npm run local`); el despliegue (pasos 4 a 6) queda aplazado.

## Puerta de salida

Abierto al público en `https://www.cursoelectronicamultimedia.com`, con la API en `https://api.cursoelectronicamultimedia.com/api/v1`:

1. El curso funciona en ordenador, tableta y móvil, y se puede instalar (PWA).
2. Registro, correo de verificación, progreso y placas funcionan en producción.
3. Hay copias de seguridad diarias, y se ha probado a restaurar una.
4. Los textos legales tienen los datos del titular y la revisión de un profesional, y el inglés está revisado. Sin esto no se abre.

## Reglas

- Una placa retirada desaparece al instante: ni la app instalada ni ninguna caché guardan respuestas de la API.
- No cambiar las lecturas grabadas ni el aspecto de las placas en escritorio.
- Sin claves en el repositorio. Sin analítica ni cookies nuevas.
- Contratar, crear cuentas y desplegar lo hace el autor, o Claude con su permiso en cada acción.

## Pasos

### 1. App instalable (PWA)

Manifiesto por idioma, iconos propios y service worker que guarda el sitio estático para usarlo sin conexión, nunca `/api`. Al publicar una versión nueva, la app se actualiza sola.

### 2. Móvil y otros navegadores

Recorrido automático con pantalla de móvil y de tableta, en vertical y horizontal, y con toques: nada se sale de la pantalla, los laboratorios y el multímetro se manejan con el dedo. Firefox y WebKit donde Playwright los tenga. Después, prueba en un móvil real (el autor).

### 3. Preparar el despliegue

Carpeta `deploy/`: Nginx, PM2, copia y restauración de la base, tarea diaria de limpieza y guía paso a paso. `_headers` de Cloudflare Pages con la CSP, probada contra el sitio construido.

Y, antes que nada de producción, `npm run local`: sitio y API juntos en el equipo del autor, con opción de abrirlo desde un móvil de la misma red.

### 4. Cuentas y servidor (autor, aplazado)

- Dominio `cursoelectronicamultimedia.com` registrado.
- Cuentas de Hetzner (servidor en la UE), Cloudflare y Brevo.

### 5. Despliegue

Seguir `deploy/README.md`. Subir la placa Samsung desde el panel, no por el repositorio.

### 6. Apertura

Datos legales, revisión profesional, revisión del inglés, restauración probada y envío real de correo.
