// Abre una copia del curso en un navegador sin conexión: los archivos salen del disco y three.js, de node_modules.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

export const ROOT = path.resolve(import.meta.dirname, '../..');
const ORIGIN = 'http://curso.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' };
const three = path.dirname(createRequire(path.join(ROOT, 'apps/web/package.json')).resolve('three/package.json'));
const CDN = {
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js': path.join(three, 'build/three.min.js'),
  'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js': path.join(three, 'examples/js/controls/OrbitControls.js'),
};

export async function launch() {
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  try {
    return await chromium.launch({ args });
  } catch (e) {
    if (!/Executable doesn't exist/.test(e.message)) throw e;
    return chromium.launch({ args, channel: 'chrome' }); // sin el navegador de Playwright, usa el Chrome instalado
  }
}

// Ventana muy alta para las mediciones: el motor no dibuja los laboratorios que quedan fuera de la pantalla
export const TALL = { width: 1280, height: 12000 };

// target: archivo .html o carpeta con index.html. start: ruta que se abre, por ejemplo '/en/' para la página en inglés.
// api: función que atiende las peticiones a /api/ del sitio (sin ella, no hay API). Devuelve la página y la lista viva
// de errores.
export async function openCourse(browser, target, { initScript, viewport = { width: 1280, height: 900 }, start = '/', api } = {}) {
  const file = fs.statSync(target).isDirectory() ? path.join(target, 'index.html') : target;
  const dir = path.resolve(path.dirname(file));
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => {
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader/i.test(m.text())) errors.push(m.type() + ': ' + m.text());
  });
  page.on('pageerror', e => errors.push('excepción: ' + e.message));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();
    if (url.origin === ORIGIN && api && url.pathname.startsWith('/api/')) return api(route);
    if (url.origin === ORIGIN) {
      const f = path.join(dir, decodeURIComponent(url.pathname === '/' ? path.basename(file) : url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname));
      if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204 });
      if (!f.startsWith(dir + path.sep) || !fs.existsSync(f)) {
        errors.push('no encontrado: ' + url.pathname);
        return route.fulfill({ status: 404 });
      }
      let body = fs.readFileSync(f);
      // Sin las tipografías del sitio, igual que la página original sin las de Google: las dos dibujan con las de reserva
      if (path.extname(f) === '.css') body = body.toString().replace(/@font-faces*{[^}]*}/g, '');
      return route.fulfill({ body, contentType: TYPES[path.extname(f)] ?? 'application/octet-stream' });
    }
    if (CDN[url.href]) return route.fulfill({ body: fs.readFileSync(CDN[url.href]), contentType: TYPES['.js'] });
    if (url.hostname === 'fonts.googleapis.com') return route.fulfill({ body: '', contentType: TYPES['.css'] });
    errors.push('petición externa no prevista: ' + url.origin);
    return route.abort();
  });
  if (initScript) await page.addInitScript(initScript);
  // Con varias pruebas a la vez el equipo va cargado y la carga puede pasar de los 30 s de Playwright
  await page.goto(ORIGIN + start, { waitUntil: 'load', timeout: 120_000 });
  return { page, errors, close: () => context.close() };
}

// Abre una lección y espera a que se vea y sus simuladores hayan arrancado (la página original los arranca todos al
// cargar). Pregunta desde aquí porque algunas herramientas paran los temporizadores de la página.
export async function openLesson(page, id) {
  await page.evaluate(h => { location.hash = h; }, id);
  const ready = i => {
    const s = document.getElementById(i);
    return s.classList.contains('show') && s.getAttribute('aria-busy') !== 'true';
  };
  for (const end = Date.now() + 120_000; !await page.evaluate(ready, id);) { // margen para un equipo cargado
    if (Date.now() > end) throw new Error('No se abre la lección ' + id);
    await new Promise(r => setTimeout(r, 50));
  }
}
