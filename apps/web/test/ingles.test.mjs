// El sitio en inglés: hace lo mismo que el español, sin textos en español y sin errores, y el cambio de idioma
// se recuerda. Requiere «npm run build».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, TALL, launch, openCourse, openLesson } from '../../../tools/lib/browser.mjs';
import { tourLessons } from '../../../tools/lib/lessons.mjs';
import { spanishIn } from '../../../tools/lib/traducciones.mjs';

const DIST = path.join(ROOT, 'apps/web/dist');
const textOf = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

test('las lecciones en inglés se comportan como las españolas y no queda español', async () => {
  const [es, en] = await Promise.all(['/', '/en/'].map(start => tourLessons(browser, DIST, start)));
  assert.deepEqual(Object.keys(en), Object.keys(es));
  for (const id of Object.keys(es)) {
    assert.equal(en[id].length, es[id].length, `${id}: distinto número de situaciones`);
    en[id].forEach((x, i) => {
      if (id !== 'indice') {
        assert.equal(x[3], es[id][i][3], `${id}, ${es[id][i][0]}: cambian los valores`);
        assert.equal(x[5], es[id][i][5], `${id}, ${es[id][i][0]}: cambian los temporizadores`);
      }
      const words = spanishIn(textOf(x[1] + ' ' + (x[4] ?? '')));
      assert.deepEqual(words, [], `${id}, ${x[0]}: queda español`);
    });
  }
});

test('los laboratorios en inglés no muestran español', async () => {
  const { page, errors, close } = await openCourse(browser, DIST, { viewport: TALL, start: '/en/' });
  try {
    for (const [lesson, boxes] of [['seguridad', ['labCon']], ['placa3d', ['labLin', 'labTr']]]) {
      await openLesson(page, lesson);
      for (const box of boxes) {
        const seen = await page.evaluate(async id => {
          const L = document.getElementById(id), out = [];
          const wait = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          const note = async what => { await wait(); out.push([what, L.innerText + ' ' + [...L.querySelectorAll('[aria-label],[title]')].map(e => e.getAttribute('aria-label') ?? e.title).join(' ')]); };
          const click = sel => L.querySelectorAll(sel).forEach(b => b.click());
          await note('inicial');
          click('[data-b]');
          await note('alimentada');
          for (const sel of ['[data-m]', '[data-p]', '[data-r="g"]', '[data-r="l"]', '[data-r="snd"]', '[data-r="mv"]', '[data-v]', '[data-r="dis"]', '[data-r="x"]', '[data-r="fix"]']) {
            click(sel);
            await note(sel);
          }
          const f = L.querySelector('[data-r="f"]');
          for (const o of [...f.options]) {
            f.value = o.value;
            f.dispatchEvent(new Event('change', { bubbles: true }));
            await note('avería ' + o.value);
          }
          click('[data-b]'); // sin alimentación se puede reparar
          click('[data-r="fix"]');
          await note('reparada');
          return out;
        }, box);
        for (const [what, text] of seen) assert.deepEqual(spanishIn(text), [], `${box}, ${what}: queda español`);
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});

test('el cambio de idioma conserva la lección y se recuerda', async () => {
  const { page, errors, close } = await openCourse(browser, DIST, { start: '/#pasivos' });
  try {
    assert.equal(await page.getAttribute('html', 'lang'), 'es');
    await Promise.all([page.waitForURL('**/en/#pasivos'), page.click('nav a[data-lang="en"]')]);
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    await page.goto(new URL('/#fundamentos', page.url()).href);
    await page.waitForURL('**/en/#fundamentos');
    assert.equal(await page.getAttribute('html', 'lang'), 'en');
    await Promise.all([page.waitForURL(u => !u.pathname.startsWith('/en/')), page.click('nav a[data-lang="es"]')]);
    assert.equal(await page.getAttribute('html', 'lang'), 'es');
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
