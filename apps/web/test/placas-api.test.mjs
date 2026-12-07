// Placas servidas por la API, en el navegador: el panel de administración sube, publica y retira; la práctica 18 las
// carga de la API; los intentos se guardan con sesión; y las lecturas (y, con placas privadas, también el aspecto)
// son las mismas que con la placa incluida en el sitio. Sin servidor de base de datos se omite, salvo con DB_EXIGIR=1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, launch, openCourse, openLesson } from '../../../tools/lib/browser.mjs';
import { PRIVATE_SITE, compare, privateBoards, record } from '../../../tools/lib/readings.mjs';
import { compareShots, shootLab } from '../../../tools/lib/visual.mjs';
import { ORIGIN, account, client, setup } from '../../api/test/ayuda.mjs';
import { buildWithApi, device, realErrors, until } from './con-api.mjs';

const SITE = path.join(os.tmpdir(), 'curso-sitio-placas-api');
const LINEAL = path.join(ROOT, 'apps/web/src/boards/lineal.json');
const PASSWORD = 'contraseña segura';
const ctx = await setup('sitio_placas', { origins: ['http://curso.test', ORIGIN], siteUrl: 'http://curso.test', secureCookie: false });
const { skip } = ctx;
let browser;

before(async () => {
  if (skip) return;
  await buildWithApi(SITE);
  browser = await launch();
  await account(ctx, 'admin@prueba.es', PASSWORD);
  await ctx.db.query("UPDATE users SET role = 'administrador' WHERE email = 'admin@prueba.es'");
  await account(ctx, 'alumno@prueba.es', PASSWORD);
});
after(async () => {
  await browser?.close();
  await ctx.close?.();
});

async function open(start = '/') {
  const c = await openCourse(browser, SITE, { api: device(ctx.app), start });
  const text = async selector => (await c.page.locator(selector).first().textContent().catch(() => '')) ?? '';
  return { ...c, text, waitText: (selector, t) => until(async () => (await text(selector)).includes(t), t) };
}
async function signIn(c, email, where) {
  await c.page.locator(where).getByLabel('Correo electrónico', { exact: true }).fill(email);
  await c.page.locator(where).getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await c.page.locator(where).getByRole('button', { name: 'Entrar', exact: true }).click();
}

test('el panel sube, publica y retira; la práctica 18 carga la placa de la API', { skip }, async () => {
  const panel = await open('/admin/');
  await signIn(panel, 'admin@prueba.es', '#panel');
  await panel.waitText('#panel', 'Has entrado como admin@prueba.es');
  const row = panel.page.locator('tr[data-placa="lineal"]');

  // Una placa que no valida: la API dice por qué
  const bad = path.join(os.tmpdir(), 'placa-mala.json');
  const doc = JSON.parse(fs.readFileSync(LINEAL, 'utf8'));
  delete doc.faults;
  fs.writeFileSync(bad, JSON.stringify(doc));
  await panel.page.locator('input[type=file]').setInputFiles(bad);
  await panel.page.getByRole('button', { name: 'Subir versión' }).click();
  await panel.waitText('#panel .msg.ko', 'La placa no pasa el validador.');
  assert.match(await panel.text('#panel .msg.ko li'), /falta el campo «faults»/);

  await panel.page.locator('input[type=file]').setInputFiles(LINEAL);
  await panel.page.getByPlaceholder('Qué cambia en esta versión').fill('primera');
  await panel.page.getByRole('button', { name: 'Subir versión' }).click();
  await panel.waitText('#panel .msg.ok', '«lineal»: guardada la versión 1');
  await until(async () => await row.count() === 1, 'la placa en la lista');
  assert.match(await row.locator('.estado').textContent(), /^Borrador/);

  // En borrador, la práctica 18 sigue sin placas
  const before = await open();
  await openLesson(before.page, 'modelos');
  assert.match(await before.text('#modelos'), /No hay placas reales disponibles en esta copia\./);
  await before.close();

  await row.getByRole('button', { name: 'Versiones' }).click();
  await row.getByRole('button', { name: 'Publicar esta' }).click();
  await until(async () => (await row.locator('.estado').textContent()) === 'Publicada · v1', 'publicada');

  const course = await open();
  await openLesson(course.page, 'modelos');
  assert.equal(await course.page.locator('#modelos h3').first().textContent(), 'Fuente lineal de 5 V');
  assert.ok(await course.page.locator('#lab-lineal canvas').count() >= 2);
  assert.doesNotMatch(await course.text('#modelos'), /No hay placas reales/);
  assert.deepEqual(realErrors(course.errors), []);
  await course.close();

  // Retirar: la siguiente visita ya no la ve; volver a publicar la devuelve
  await row.getByRole('button', { name: 'Retirar' }).click();
  await until(async () => (await row.locator('.estado').textContent()) === 'Retirada · v1', 'retirada');
  const after = await open();
  await openLesson(after.page, 'modelos');
  assert.match(await after.text('#modelos'), /No hay placas reales disponibles en esta copia\./);
  assert.equal(await after.page.locator('#lab-lineal').count(), 0);
  await after.close();
  await row.getByRole('button', { name: 'Volver a publicar' }).click();
  await until(async () => (await row.locator('.estado').textContent()) === 'Publicada · v1', 'publicada de nuevo');
  assert.deepEqual(realErrors(panel.errors), []);
  await panel.close();

  // Una cuenta sin el rol no entra al panel
  const other = await open('/admin/');
  await signIn(other, 'alumno@prueba.es', '#panel');
  await other.waitText('#panel', 'no es de administrador');
  assert.equal(await other.page.locator('input[type=file]').count(), 0);
  await other.close();
});

test('con sesión, cada avería reparada se guarda como intento', { skip }, async () => {
  const count = async () => (await ctx.db.query('SELECT COUNT(*) AS n FROM fault_attempts'))[0][0].n;
  const repair = async c => {
    await openLesson(c.page, 'modelos');
    const select = c.page.locator('#lab-lineal [data-r="f"]');
    const fault = await select.locator('option').nth(1).getAttribute('value');
    await select.selectOption(fault);
    await c.page.locator('#lab-lineal [data-r="fix"]').click();
    return fault;
  };
  // Sin sesión no se guarda nada
  const anon = await open();
  await repair(anon);
  await new Promise(r => setTimeout(r, 300));
  assert.equal(await count(), 0);
  await anon.close();

  const c = await open();
  await c.page.evaluate(() => { location.hash = 'cuenta'; });
  await signIn(c, 'alumno@prueba.es', '#cuenta');
  await c.waitText('#cuenta h2', 'Tu cuenta');
  const fault = await repair(c);
  await until(async () => await count() === 1, 'el intento');
  const [[a]] = await ctx.db.query('SELECT a.fault_id, a.board_version, a.repaired, u.email FROM fault_attempts a JOIN users u ON u.id = a.user_id');
  assert.deepEqual(a, { fault_id: fault, board_version: 1, repaired: 1, email: 'alumno@prueba.es' });
  assert.equal((await client(ctx.app).get('/attempts?board=lineal')).status, 401);
  assert.deepEqual(realErrors(c.errors), []);
  await c.close();
});

test('la placa servida por la API mide lo mismo que la del sitio', { skip }, async () => {
  const expected = JSON.parse(fs.readFileSync(path.join(ROOT, 'packages/board-engine/test/fixtures/lineal.json'), 'utf8'));
  const board = { nombre: 'lineal', seccion: 'modelos', raiz: '#lab-lineal', api: device(ctx.app) };
  const { total, diffs } = compare(expected, await record(browser, SITE, board));
  assert.equal(diffs.length, 0, `${diffs.length} diferencias de ${total}:\n${diffs.slice(0, 5).join('\n')}`);
});

// Las placas privadas, completas, subidas y publicadas: mismas lecturas que las grabadas y mismo aspecto que en el
// sitio privado, que las incluye al construirse
const full = privateBoards().filter(b => b.sitio === PRIVATE_SITE);
test('las placas privadas servidas por la API: lecturas y aspecto', { skip: skip || (!full.length && 'sin placas privadas en esta copia') }, async () => {
  const admin = client(ctx.app);
  await admin.post('/auth/login', { email: 'admin@prueba.es', password: PASSWORD });
  for (const b of full) {
    const dir = path.dirname(path.dirname(b.fixture)); // private-boards/<placa>/fixtures/…
    const up = await admin.post('/admin/boards', { documento: fs.readFileSync(path.join(dir, 'placa.json'), 'utf8') });
    assert.ok([200, 201].includes(up.status), JSON.stringify(up.json));
    await admin.post(`/admin/boards/${up.json.slug}/publish`, { version: up.json.version });
  }
  for (const b of full) {
    const viaApi = { ...b, api: device(ctx.app) };
    const expected = JSON.parse(fs.readFileSync(b.fixture, 'utf8'));
    const { total, diffs } = compare(expected, await record(browser, SITE, viaApi));
    assert.equal(diffs.length, 0, `${b.nombre}: ${diffs.length} diferencias de ${total}:\n${diffs.slice(0, 5).join('\n')}`);
    const shots = compareShots(await shootLab(browser, PRIVATE_SITE, b), await shootLab(browser, SITE, viaApi));
    assert.equal(shots.length, 0, `${b.nombre}: ${shots.length} diferencias de aspecto:\n${shots.slice(0, 5).map(d => d.texto).join('\n')}`);
  }
});
