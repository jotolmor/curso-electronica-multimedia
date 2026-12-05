// El sitio construido abre todas las lecciones y responde a todos los controles sin errores de consola.
// Deja una captura de cada laboratorio en capturas/ (git la ignora). Requiere «npm run build».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, openCourse } from '../../../tools/lib/browser.mjs';

const DIST = path.join(ROOT, 'apps/web/dist');
const SHOTS = path.join(ROOT, 'capturas');
let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

// En la página: usa todos los controles de una lección y devuelve los que dejan valores rotos
async function useEverything(id) {
  const s = document.getElementById(id);
  const bad = [];
  const check = w => { if (/\b(NaN|undefined|Infinity)\b|\[object/.test(s.innerText)) bad.push(w); };
  const wait = () => new Promise(r => setTimeout(r, 10));
  const set = async (x, v) => {
    x.value = v;
    for (const t of ['input', 'change']) x.dispatchEvent(new Event(t, { bubbles: true }));
    await wait();
    check(x.id + '=' + v);
  };
  for (const b of s.querySelectorAll('button')) {
    if (b.closest('a') || !b.isConnected) continue;
    b.click();
    await wait();
    check(b.textContent);
  }
  for (const x of s.querySelectorAll('select')) for (const o of [...x.options]) await set(x, o.value);
  for (const x of s.querySelectorAll('input[type=range]')) for (const v of [x.min, x.max]) await set(x, v);
  return bad;
}

test('todas las lecciones y sus controles', async () => {
  const { page, errors, close } = await openCourse(browser, DIST);
  const ids = await page.$$eval('section.mod', a => a.map(s => s.id));
  assert.equal(ids.length, 19);
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const id of ids) {
    await page.evaluate(h => { location.hash = h; }, id);
    await page.waitForFunction(i => document.getElementById(i).classList.contains('show'), id);
    assert.deepEqual(await page.evaluate(useEverything, id), [], 'valores rotos en ' + id);
    assert.deepEqual(errors, [], 'errores en ' + id);
    const sims = await page.$$(`#${id} .sim:has(canvas)`);
    for (const [n, sim] of sims.entries()) await sim.screenshot({ path: path.join(SHOTS, `${id}-${n + 1}.png`) });
  }
  await close();
});

test('el progreso se guarda en el navegador con la clave de siempre', async () => {
  const { page, close } = await openCourse(browser, DIST);
  await page.evaluate(() => { location.hash = 'fundamentos'; });
  await page.locator('#fundamentos').getByRole('button', { name: 'Marcar como completada' }).click();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('curso-elec'))), { fundamentos: true });
  await page.reload();
  assert.equal(await page.textContent('#ptxt'), '1 de 18 lecciones completadas');
  await close();
});
