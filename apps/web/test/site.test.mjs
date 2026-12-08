// El sitio construido abre todas las lecciones y responde a todos los controles sin errores de consola.
// Deja una captura de cada laboratorio en capturas/ (git la ignora). Requiere «npm run build».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch, openCourse, openLesson } from '../../../tools/lib/browser.mjs';
import { PRIVATE_SITE, privateBoards, publishedBoards } from '../../../tools/lib/readings.mjs';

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

async function checkLessons(site, shots, choose = ids => ids) {
  const { page, errors, close } = await openCourse(browser, site);
  const ids = choose(await page.$$eval('section.mod', a => a.map(s => s.id)));
  fs.mkdirSync(shots, { recursive: true });
  for (const id of ids) {
    await openLesson(page, id);
    assert.deepEqual(await page.evaluate(useEverything, id), [], 'valores rotos en ' + id);
    assert.deepEqual(errors, [], 'errores en ' + id);
    const sims = await page.$$(`#${id} .sim:has(canvas)`);
    for (const [n, sim] of sims.entries()) await sim.screenshot({ path: path.join(shots, `${id}-${n + 1}.png`) });
  }
  await close();
  return ids.length;
}

test('todas las lecciones y sus controles', async () => {
  assert.equal(await checkLessons(DIST, SHOTS), 19);
});

test('la práctica 18 con las placas reales publicadas', { skip: !publishedBoards().length && 'sin placas publicadas' }, async () => {
  for (const { seccion, raiz } of publishedBoards()) {
    const { page, errors, close } = await openCourse(browser, DIST);
    await openLesson(page, seccion);
    assert.equal(await page.locator(raiz + ' canvas').count(), 2);
    assert.deepEqual(errors, []);
    await close();
  }
});

const PRIVATE = path.join(ROOT, 'private-boards');
const skip = !privateBoards().length && 'sin placas privadas en esta copia';

test('la práctica 18 con las placas privadas', { skip }, async () => {
  for (const { seccion, raiz } of privateBoards()) {
    assert.equal(await checkLessons(PRIVATE_SITE, path.join(PRIVATE, 'capturas'), () => [seccion]), 1);
    const { page, close } = await openCourse(browser, PRIVATE_SITE);
    await openLesson(page, seccion);
    assert.equal(await page.locator(raiz + ' canvas').count(), 2);
    await close();
  }
});

// Solo tiene sentido si alguna placa privada no se publica: las de src/placas-reales llevan los términos a propósito
const unpublished = privateBoards().filter(b => !fs.existsSync(path.join(ROOT, 'apps/web/src/placas-reales', b.nombre)));
test('el sitio que se publica no lleva las placas privadas', { skip: skip || (!unpublished.length && 'todas las placas privadas se publican') }, () => {
  const terms = fs.readFileSync(path.join(PRIVATE, 'check-terms.txt'), 'utf8').split('\n').map(t => t.trim().toLowerCase()).filter(t => t && !t.startsWith('#'));
  const count = dir => {
    const text = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
      .map(f => fs.readFileSync(path.join(f.parentPath, f.name), 'utf8')).join('\n');
    return terms.filter(t => text.toLowerCase().includes(t)).length;
  };
  assert.ok(count(PRIVATE_SITE) > 10, 'los términos se buscan bien');
  assert.equal(count(DIST), 0);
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

test('los laboratorios se descargan al abrir su lección, y se reintenta si fallan', async () => {
  const { page, close } = await openCourse(browser, DIST);
  const loaded = [];
  page.on('request', r => loaded.push(r.url()));
  const labs = () => loaded.filter(u => /laboratorio/.test(u)).length;
  await openLesson(page, 'pasivos');
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').filter(r => /laboratorio/.test(r.name)).length), 0);
  const block = route => route.abort();
  await page.route(/laboratorio-conmutada/, block);
  await openLesson(page, 'seguridad');
  assert.equal(await page.textContent('#labCon'), 'No se pudo cargar el motor 3D en este navegador.');
  await page.unroute(/laboratorio-conmutada/, block);
  await openLesson(page, 'inicio');
  await openLesson(page, 'seguridad');
  assert.equal(await page.locator('#labCon [data-error]').count(), 0);
  assert.ok(await page.locator('#labCon canvas').count() >= 2);
  // Al volver, el laboratorio sigue como estaba y no se descarga otra vez
  const before = labs();
  await page.locator('#labCon [data-s="cap"]').click();
  const text = await page.locator('#labCon [data-r="in"]').textContent();
  await openLesson(page, 'inicio');
  await openLesson(page, 'seguridad');
  assert.equal(await page.locator('#labCon [data-r="in"]').textContent(), text);
  assert.equal(labs(), before);
  await close();
});
