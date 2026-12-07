// La app instalable, servida desde localhost (contexto seguro, donde hay service worker) en una subcarpeta, como en
// GitHub Pages: se instala, funciona sin conexión, no guarda /api ni /admin/ y se actualiza sola sin mezclar versiones.
// Requiere «npm run build».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { ROOT, launch, openLesson } from '../../../tools/lib/browser.mjs';
import { writeServiceWorker } from '../vite.config.js';
import { until } from './con-api.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const site = fs.mkdtempSync(path.join(os.tmpdir(), 'curso-pwa-'));
const SUB = '/curso-electronica-multimedia';
let browser, server, origin, apiCalls = 0, down = false;

before(async () => {
  fs.cpSync(path.join(ROOT, 'apps/web/dist'), site, { recursive: true });
  // El sitio público no lleva panel; uno de pega comprueba que el service worker no lo guarda
  fs.mkdirSync(path.join(site, 'admin'));
  fs.writeFileSync(path.join(site, 'admin/index.html'), '<!DOCTYPE html><title>Panel</title>');
  server = http.createServer((req, res) => {
    if (down) return req.socket.destroy();
    const full = new URL(req.url, 'http://x').pathname;
    if (!full.startsWith(SUB + '/')) return res.writeHead(404).end();
    const pathname = full.slice(SUB.length);
    if (pathname.startsWith('/api/')) return res.writeHead(200, { 'content-type': 'application/json' }).end(`{"n":${++apiCalls}}`);
    const file = path.join(site, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    if (!file.startsWith(site) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  origin = `http://localhost:${server.address().port}${SUB}`;
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
  fs.rmSync(site, { recursive: true, force: true });
});

async function open() {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(origin + '/', { timeout: 120_000 });
  await until(() => page.evaluate(() => !!navigator.serviceWorker.controller), 'el service worker', 60_000);
  return { context, page, errors };
}

const cached = page => page.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys())
  .map(async k => [k, (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname)]))));

test('se instala y funciona sin conexión; /api y /admin/ no se guardan', async () => {
  const { context, page, errors } = await open();
  for (const [lang, base] of [['es', '/'], ['en', '/en/']]) {
    const url = origin + base + 'manifest.webmanifest';
    const manifest = await (await fetch(url)).json();
    assert.deepEqual([manifest.lang, new URL(manifest.start_url, url).pathname, new URL(manifest.scope, url).pathname], [lang, SUB + base, SUB + '/']);
    for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(site, new URL(icon.src, url).pathname.slice(SUB.length))), icon.src);
  }
  const cdp = await context.newCDPSession(page);
  assert.deepEqual((await cdp.send('Page.getAppManifest')).errors, []);
  assert.deepEqual((await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(e => e !== 'in-incognito'), []);

  const api = () => page.evaluate(async () => (await (await fetch('api/v1/catalog')).json()).n);
  assert.notEqual(await api(), await api());
  assert.equal(await page.evaluate(async () => (await fetch('admin/')).status), 200);

  down = true;
  await context.setOffline(true);
  try {
    await page.reload();
    for (const id of await page.$$eval('section.mod', a => a.map(s => s.id))) {
      await openLesson(page, id);
      assert.equal(await page.locator(`#${id} [data-error]`).count(), 0, id);
    }
    await openLesson(page, 'seguridad');
    assert.ok(await page.locator('#labCon canvas').count() >= 2);
    assert.deepEqual(errors, []);
    for (const url of ['/en/', '/legal/cookies.html', '/en/legal/privacidad']) {
      await page.goto(origin + url);
      assert.equal(await page.locator('h1').count() > 0, true, url);
    }
    await assert.rejects(api());
    const other = await context.newPage();
    await assert.rejects(other.goto(origin + '/admin/'));
    const files = Object.values(await cached(page)).flat();
    assert.ok(files.some(f => /laboratorio/.test(f)));
    assert.ok(files.every(f => f.startsWith(SUB + '/')));
    assert.deepEqual(files.filter(f => /\/(api|admin)\/|\/admin-|sw\.js/.test(f)), []);
  } finally {
    down = false;
    await context.close();
  }
});

test('al publicar se actualiza sola, sin mezclar versiones y limpiando las cachés viejas', async () => {
  const { context, page } = await open();
  const index = path.join(site, 'index.html');
  const original = fs.readFileSync(index, 'utf8');
  const names = [Object.keys(await cached(page))[0]];
  for (const n of [2, 3]) {
    fs.writeFileSync(index, original.replace(/<title>[^<]*<\/title>/, `<title>Versión ${n}</title>`));
    writeServiceWorker(site);
    // La versión nueva toma el mando cuando está entera; entonces ya se han limpiado las cachés viejas
    await page.evaluate(() => new Promise((done, fail) => {
      navigator.serviceWorker.addEventListener('controllerchange', done, { once: true });
      navigator.serviceWorker.getRegistration().then(r => r.update()).catch(fail);
    }));
    const keys = await until(async () => {
      const k = Object.keys(await cached(page));
      return k.length === 2 && !k.includes(names.at(-2)) && k;
    }, 'la versión ' + n, 60_000);
    names.push(keys.find(x => x !== names.at(-1)));
    assert.deepEqual(keys, names.slice(-2));
    await page.reload();
    assert.equal(await page.title(), 'Versión ' + n);
  }
  // Un cambio publicado sin versión nueva del service worker no se mezcla con la guardada
  fs.writeFileSync(index, original);
  await page.reload();
  assert.equal(await page.title(), 'Versión 3');
  await context.close();
});
