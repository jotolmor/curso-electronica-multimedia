// La CSP de cada página (una <meta> que pone vite.config.js al construir, porque GitHub Pages no deja poner cabeceras)
// y las cabeceras de apps/web/public/_headers, para los servidores que lo leen: se sirve el sitio construido con ellas,
// por HTTP en este equipo, y se recorren lecciones, laboratorios, páginas legales y panel sin ninguna violación de la CSP.
// Requiere «npm run build». La parte de la cuenta y las placas de la API construye una copia con la dirección de la
// API de producción y la simula: el navegador no puede salir de este equipo.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { build } from 'vite';
import { ROOT, openLesson } from '../../../tools/lib/browser.mjs';
import { staticSite } from '../../../tools/lib/sitio-estatico.mjs';

const DIST = path.join(ROOT, 'apps/web/dist');
const API_URL = 'https://api.cursoelectronicamultimedia.com/api/v1';
const API_ORIGIN = new URL(API_URL).origin;
async function serve(dir) {
  const server = http.createServer(staticSite(dir));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { origin: `http://localhost:${server.address().port}`, close: () => new Promise(r => { server.close(r); server.closeAllConnections(); }) };
}

let browser;
let site;
before(async () => {
  // Fuera de este equipo no se resuelve ningún nombre
  const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'];
  try {
    browser = await chromium.launch({ args });
  } catch (e) {
    if (!/Executable doesn't exist/.test(e.message)) throw e;
    browser = await chromium.launch({ args, channel: 'chrome' });
  }
  site = await serve(DIST);
});
after(async () => { await browser?.close(); await site?.close(); });

/* Página que apunta las violaciones de la CSP y los errores de consola */
async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  const errors = [];
  await context.exposeBinding('violacion', (source, v) => errors.push('CSP ' + v));
  await context.addInitScript(() => document.addEventListener('securitypolicyviolation',
    e => window.violacion(`${e.violatedDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber} en ${location.pathname}`)));
  const page = await context.newPage();
  // Chromium sin Web Bluetooth (Linux) no reconoce «bluetooth» en Permissions-Policy; Chrome en Windows,
  // macOS y Android sí, y ahí la cabecera lo bloquea: se deja y se ignora ese aviso
  page.on('console', m => {
    if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|Service Worker registration blocked by Playwright|Unrecognized feature: 'bluetooth'/i.test(m.text())) errors.push(m.type() + ': ' + m.text());
  });
  page.on('pageerror', e => errors.push('excepción: ' + e.message));
  return { context, page, errors };
}
const go = (page, url) => page.goto(url, { waitUntil: 'load', timeout: 120_000 });

// En la página: usa los controles de una lección
async function useEverything(id) {
  const s = document.getElementById(id);
  const wait = () => new Promise(r => setTimeout(r, 10));
  for (const b of s.querySelectorAll('button')) {
    if (b.closest('a') || !b.isConnected) continue;
    b.click();
    await wait();
  }
  for (const x of s.querySelectorAll('select, input[type=range]')) {
    for (const v of x.options ? [...x.options].map(o => o.value) : [x.min, x.max]) {
      x.value = v;
      for (const t of ['input', 'change']) x.dispatchEvent(new Event(t, { bubbles: true }));
      await wait();
    }
  }
}

const metaPolicy = html => /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(html)?.[1];

test('cada página lleva su CSP, con los hashes de sus scripts en línea y nada más', () => {
  const pages = fs.readdirSync(DIST, { recursive: true }).filter(f => f.endsWith('.html'));
  assert.ok(pages.length >= 8, pages.join(' '));
  for (const f of pages) {
    const html = fs.readFileSync(path.join(DIST, f), 'utf8').replace(/\r\n/g, '\n');
    const policy = metaPolicy(html);
    assert.ok(policy, `${f}: sin CSP`);
    assert.ok(html.indexOf(policy) < html.search(/<script\b/), `${f}: la CSP tiene que ir antes del primer script`);
    const listed = new Set(policy.split(';').map(d => d.trim().split(/\s+/)).find(d => d[0] === 'script-src').filter(s => s.startsWith("'sha256-")));
    const used = new Set();
    for (const [, attrs, body] of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (!/\ssrc=/.test(attrs)) used.add(`'sha256-${crypto.createHash('sha256').update(body).digest('base64')}'`);
    }
    assert.deepEqual([...listed].sort(), [...used].sort(), f);
    assert.doesNotMatch(html, /<[a-z][^<>]*\son[a-z]+\s*=/i, `${f}: manejador en línea, que la CSP bloquea`);
    assert.doesNotMatch(html, /<style\b/i, `${f}: <style> en línea, que la CSP bloquea`);
  }
  assert.ok(!fs.existsSync(path.join(DIST, 'admin')), 'sin API no se publica el panel');
});

test('las cabeceras de seguridad están, y la CSP bloquea lo que no es del sitio', async () => {
  const { context, page, errors } = await open();
  try {
    const h = (await go(page, site.origin + '/')).headers();
    const policy = metaPolicy(await page.content());
    assert.match(h['content-security-policy'], /frame-ancestors 'none'/);
    assert.match(policy, /style-src-attr 'unsafe-inline'/);
    assert.match(h['strict-transport-security'], /max-age=\d{7,}/);
    assert.equal(h['x-content-type-options'], 'nosniff');
    assert.ok(h['referrer-policy'] && h['permissions-policy']);
    assert.equal((await fetch(site.origin.replace('localhost', '127.0.0.1') + '/sw.js')).headers.get('cache-control'), 'no-cache');
    for (const d of ["worker-src 'self'", "manifest-src 'self'", "connect-src 'self'"]) assert.ok(policy.includes(d), d);
    for (const line of fs.readFileSync(path.join(DIST, '_headers'), 'utf8').split('\n')) assert.ok(line.length <= 2000, 'Pages no admite líneas de más de 2000');
    assert.deepEqual(errors, []);
    await page.evaluate(() => document.head.append(Object.assign(document.createElement('script'), { textContent: 'window.colado = 1' })));
    assert.equal(await page.evaluate(() => window.colado), undefined);
    await new Promise(r => setTimeout(r, 200));
    assert.ok(errors.some(e => e.startsWith('CSP script-src')), 'las violaciones se detectan');
  } finally {
    await context.close();
  }
});

for (const base of ['/', '/en/']) {
  test(`lecciones, laboratorios y páginas legales sin violaciones (${base})`, async () => {
    const { context, page, errors } = await open();
    try {
      await go(page, site.origin + base);
      const ids = await page.$$eval('section.mod', a => a.map(s => s.id));
      assert.equal(ids.length, 19);
      for (const id of ids) {
        await openLesson(page, id);
        await page.evaluate(useEverything, id);
        assert.deepEqual(errors, [], id);
      }
      // El service worker, si el sitio lo lleva, se instala con la CSP puesta
      if (fs.existsSync(path.join(DIST, 'sw.js'))) await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      for (const p of ['aviso-legal', 'privacidad', 'cookies']) {
        await go(page, `${site.origin}${base}legal/${p}.html`);
        await page.evaluate(() => document.fonts.ready.then(() => true));
        assert.deepEqual(errors, [], p);
      }
      // El script en línea de las legales se ejecuta: guarda el idioma elegido
      const other = base === '/' ? 'en' : 'es';
      await page.click(`a[data-lang="${other}"]`);
      await page.waitForLoadState('load');
      assert.equal(await page.evaluate(() => localStorage.getItem('curso-elec-idioma')), other);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  });
}

test('con la API en su dirección de producción: cuenta, placa de la API y panel', async () => {
  const dir = path.join(os.tmpdir(), 'curso-sitio-cabeceras');
  process.env.VITE_API_URL = API_URL;
  try {
    await build({ root: path.join(ROOT, 'apps/web'), configFile: path.join(ROOT, 'apps/web/vite.config.js'), logLevel: 'warn', build: { outDir: dir, emptyOutDir: true } });
  } finally {
    delete process.env.VITE_API_URL;
  }
  assert.match(metaPolicy(fs.readFileSync(path.join(dir, 'index.html'), 'utf8')), new RegExp(`connect-src 'self' ${API_ORIGIN}(;|$)`));
  const api = await serve(dir);
  // Sin service worker: las peticiones que pasan por él no se pueden simular
  const { context, page, errors } = await open({ serviceWorkers: 'block' });
  const asked = [];
  const board = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/boards/lineal.json'), 'utf8'));
  await context.route(API_ORIGIN + '/**', route => {
    const url = new URL(route.request().url());
    asked.push(url.pathname);
    const body = url.pathname.endsWith('/auth/session') ? { usuario: null }
      : url.pathname.endsWith('/catalog') ? { lecciones: [], placas: [{ slug: board.id, version: 1 }] }
        : url.pathname.endsWith('/boards/' + board.id) ? board : null;
    return route.fulfill({
      status: body ? 200 : 401, contentType: 'application/json',
      headers: { 'access-control-allow-origin': api.origin, 'access-control-allow-credentials': 'true' },
      body: JSON.stringify(body ?? { error: { codigo: 'sin_sesion' } }),
    });
  });
  try {
    await go(page, api.origin + '/');
    await page.locator('nav a.acct').first().waitFor();
    await page.evaluate(() => { location.hash = 'cuenta/registro'; });
    await openLesson(page, 'modelos');
    await page.locator('#modelos [data-placas] canvas').first().waitFor();
    await page.evaluate(useEverything, 'modelos');
    assert.ok(asked.includes('/api/v1/auth/session') && asked.includes('/api/v1/boards/' + board.id), asked.join(' '));
    assert.deepEqual(errors, []);
    await go(page, api.origin + '/admin/');
    await page.waitForLoadState('networkidle');
    // Sin sesión de administrador, la API responde 401 y la consola lo anota
    assert.deepEqual(errors.filter(e => !/Failed to load resource/.test(e)), []);
  } finally {
    await context.close();
    await api.close();
  }
});
