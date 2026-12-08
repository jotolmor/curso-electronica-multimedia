// Las lecciones, los cuestionarios y los simuladores del sitio construido hacen lo mismo que los de curso/index.html.
// Requiere «npm run build».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ROOT, launch } from '../../../tools/lib/browser.mjs';
import { tourLessons } from '../../../tools/lib/lessons.mjs';
import { publishedBoards } from '../../../tools/lib/readings.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

test('lecciones, cuestionarios y simuladores como en la página original', async () => {
  const [a, b] = await Promise.all(['curso/index.html', 'apps/web/dist'].map(t => tourLessons(browser, path.join(ROOT, t))));
  assert.deepEqual(Object.keys(b), Object.keys(a));
  assert.equal(Object.keys(a).length, 20);
  const PARTS = ['situación', 'HTML', 'dibujos', 'valores', 'etiqueta', 'temporizadores'];
  // La lección de las placas reales publicadas no está en curso/index.html: la comprueban site.test.mjs (que se monta)
  // y readings.test.mjs (sus lecturas)
  const skip = new Set(publishedBoards().map(b => b.seccion));
  for (const id of Object.keys(a).filter(id => !skip.has(id))) {
    assert.equal(b[id].length, a[id].length, id);
    a[id].forEach((x, i) => x.forEach((v, n) => {
      const w = b[id][i][n];
      if (v === w) return;
      const at = [...v].findIndex((c, k) => c !== w[k]);
      assert.fail(`${id}, ${x[0]}: cambia ${PARTS[n]}\n  antes: ${v.slice(Math.max(0, at - 60), at + 120)}\n  ahora: ${w.slice(Math.max(0, at - 60), at + 120)}`);
    }));
  }
});
