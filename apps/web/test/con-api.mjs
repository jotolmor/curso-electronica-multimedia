// Ayuda para las pruebas del sitio con API: construye una copia con VITE_API_URL (la de «npm run build» no tiene API)
// y pasa a la API de pruebas, sin abrir puertos (inject), las peticiones que la página hace a /api/.
import path from 'node:path';
import { build } from 'vite';
import { ROOT } from '../../../tools/lib/browser.mjs';

export async function buildWithApi(outDir) {
  process.env.VITE_API_URL = '/api/v1';
  try {
    await build({ root: path.join(ROOT, 'apps/web'), configFile: path.join(ROOT, 'apps/web/vite.config.js'), logLevel: 'warn', build: { outDir, emptyOutDir: true } });
  } finally {
    delete process.env.VITE_API_URL;
  }
}

/* Un equipo, para openCourse(…, { api }): pasa las peticiones a la API y guarda su cookie de sesión, como haría el
   navegador */
export function device(app) {
  let cookie = null;
  return async route => {
    const r = route.request();
    const url = new URL(r.url());
    const headers = { ...r.headers() };
    delete headers.cookie;
    if (cookie) headers.cookie = cookie;
    const res = await app.inject({ method: r.method(), url: url.pathname + url.search, headers, payload: r.postDataBuffer() ?? undefined });
    const m = /^sesion=([^;]*)/m.exec([].concat(res.headers['set-cookie'] ?? []).join('\n'));
    if (m) cookie = m[1] ? `sesion=${m[1]}` : null;
    const out = {};
    for (const [k, v] of Object.entries(res.headers)) if (!['set-cookie', 'content-length', 'connection', 'transfer-encoding'].includes(k)) out[k] = String(v);
    await route.fulfill({ status: res.statusCode, headers: out, body: res.rawPayload });
  };
}

export async function until(fn, what, ms = 15_000) {
  for (const end = Date.now() + ms; ;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error('No llega: ' + what);
    await new Promise(r => setTimeout(r, 50));
  }
}

// Las respuestas 4xx de la API las anota la consola del navegador; las demás cosas que salgan son errores de verdad
export const realErrors = errors => errors.filter(e => !/Failed to load resource/.test(e));
