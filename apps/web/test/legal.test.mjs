// Las páginas legales: se construyen en los dos idiomas, sus enlaces (los suyos, los del pie del índice y el del
// registro) llevan a páginas que existen y no hay errores de consola. Requiere «npm run build». La parte del registro
// construye una copia con API, con una API simulada que solo dice que no hay sesión.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, launch, openCourse } from '../../../tools/lib/browser.mjs';
import { buildWithApi, until } from './con-api.mjs';

const DIST = path.join(ROOT, 'apps/web/dist');
const PAGES = ['aviso-legal', 'privacidad', 'cookies'];
let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

for (const [lang, base] of [['es', '/'], ['en', '/en/']]) {
  test(`pie del índice y páginas legales (${lang})`, async () => {
    const { page, errors, close } = await openCourse(browser, DIST, { start: base });
    try {
      const footer = await page.$$eval('nav [data-legal] a', a => a.map(x => x.href));
      assert.deepEqual(footer.map(u => new URL(u).pathname), PAGES.map(p => `${base}legal/${p}.html`));
      for (const [i, name] of PAGES.entries()) {
        assert.ok(fs.existsSync(path.join(ROOT, `apps/web/src/legal/es/${name}.html`)), `falta src/legal/es/${name}.html`);
        await page.goto(footer[i]);
        assert.equal(await page.getAttribute('html', 'lang'), lang);
        assert.equal(await page.locator('main h1').count(), 1, name);
        // Cada enlace relativo de la página (a otra legal, al curso, al otro idioma) existe en lo construido
        const links = await page.$$eval('main a[href]', a => a.map(x => x.href));
        for (const link of links.map(l => new URL(l)).filter(l => l.origin === new URL(footer[i]).origin)) {
          const file = path.join(DIST, link.pathname, link.pathname.endsWith('/') ? 'index.html' : '');
          assert.ok(fs.existsSync(file), `${name}: enlace roto ${link.pathname}`);
        }
      }
      // Al otro idioma y de vuelta al curso, en el idioma elegido
      const other = lang === 'es' ? 'en' : 'es';
      await page.click(`a[data-lang="${other}"]`);
      await page.waitForURL(u => u.pathname === `${other === 'en' ? '/en/' : '/'}legal/cookies.html`);
      await page.click('.legal-top a:not([data-lang])');
      await page.waitForURL(u => u.pathname === (other === 'en' ? '/en/' : '/'));
      assert.deepEqual(errors, []);
    } finally {
      await close();
    }
  });
}

test('el botón de Ko-fi solo sale con su dirección', async () => {
  const site = path.join(os.tmpdir(), 'curso-sitio-apoyo');
  process.env.KOFI_URL = 'https://ko-fi.com/ejemplo';
  try {
    await buildWithApi(site);
  } finally {
    delete process.env.KOFI_URL;
  }
  for (const base of ['', 'en']) {
    const html = fs.readFileSync(path.join(site, base, 'index.html'), 'utf8');
    assert.match(html, /<a class="apoyo" data-apoyo href="https:\/\/ko-fi\.com\/ejemplo" target="_blank" rel="noopener noreferrer">/);
    assert.doesNotMatch(fs.readFileSync(path.join(DIST, base, 'index.html'), 'utf8'), /__KOFI__|ko-fi\.com\/ejemplo/);
  }
});

test('el registro enlaza la política de privacidad de su idioma', async () => {
  const site = path.join(os.tmpdir(), 'curso-sitio-legal');
  await buildWithApi(site);
  const api = route => route.fulfill({ contentType: 'application/json', body: '{"usuario":null}' });
  for (const [base, label] of [['/', 'Leer la política de privacidad'], ['/en/', 'Read the privacy policy']]) {
    const { page, errors, close } = await openCourse(browser, site, { api, start: base });
    try {
      await until(async () => await page.locator('nav a.acct').count(), 'la cuenta');
      await page.evaluate(() => { location.hash = 'cuenta/registro'; });
      const link = page.getByRole('link', { name: label });
      const href = await link.evaluate(x => x.href); // se abre en otra pestaña: aquí se sigue en esta
      assert.equal(new URL(href).pathname, base + 'legal/privacidad.html');
      await page.goto(href);
      assert.equal(await page.locator('main h1').count(), 1);
      assert.deepEqual(errors, []);
    } finally {
      await close();
    }
  }
});
