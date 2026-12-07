// Placas desde la base: panel de administración (subir, versiones, publicar, retirar, plan), catálogo, documento
// publicado e intentos de diagnóstico. Cada usuario solo ve lo suyo y la administración exige el rol.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { account, client, setup } from './ayuda.mjs';

const BOARDS = path.resolve(import.meta.dirname, '../../web/src/boards');
const text = name => fs.readFileSync(path.join(BOARDS, name + '.json'), 'utf8');
const ctx = await setup('placas');
const { skip } = ctx;
let admin, alumna;

before(async () => {
  if (skip) return;
  admin = await account(ctx, 'admin@prueba.es');
  await ctx.db.query("UPDATE users SET role = 'administrador' WHERE email = 'admin@prueba.es'");
  alumna = await account(ctx, 'alumna@prueba.es');
});
after(() => ctx.close?.());

test('la administración exige sesión y rol de administrador', { skip }, async () => {
  const anon = client(ctx.app);
  for (const [m, url, body] of [['get', '/admin/boards'], ['post', '/admin/boards', { documento: text('lineal') }],
    ['get', '/admin/boards/lineal/versions'], ['post', '/admin/boards/lineal/publish', { version: 1 }], ['patch', '/admin/boards/lineal', { estado: 'retirada' }]]) {
    assert.equal((await anon[m](url, body)).json.error.codigo, 'sin_sesion', url);
    assert.equal((await alumna[m](url, body)).json.error.codigo, 'prohibido', url);
  }
  // Ni un administrador sube desde otro sitio
  assert.equal((await admin.post('/admin/boards', { documento: text('lineal') }, { origin: 'https://otro.test' })).json.error.codigo, 'origen_no_permitido');
  const [[{ n }]] = await ctx.db.query('SELECT COUNT(*) AS n FROM boards');
  assert.equal(n, 0);
});

test('subir, ver versiones, publicar y retirar al instante', { skip }, async () => {
  const lineal = text('lineal');
  const up = await admin.post('/admin/boards', { documento: lineal, nota: 'primera' });
  assert.equal(up.status, 201);
  assert.deepEqual(up.json, { slug: 'lineal', version: 1, sinCambios: false });
  assert.deepEqual((await admin.post('/admin/boards', { documento: lineal })).json, { slug: 'lineal', version: 1, sinCambios: true });

  // En borrador no existe para el público
  assert.deepEqual((await client(ctx.app).get('/catalog')).json.placas, []);
  assert.equal((await client(ctx.app).get('/boards/lineal')).status, 404);
  assert.equal((await admin.patch('/admin/boards/lineal', { estado: 'publicada' })).json.error.codigo, 'sin_version_publicada');

  const pub = await admin.post('/admin/boards/lineal/publish', { version: 1 });
  assert.equal(pub.json.estado, 'publicada');
  assert.equal(pub.json.versionPublicada, 1);
  const cat = (await client(ctx.app).get('/catalog')).json;
  assert.deepEqual(cat.placas, [{ slug: 'lineal', nombre: { es: 'Fuente lineal de 5 V', en: '5 V linear power supply' }, version: 1, planMinimo: 'gratuito' }]);
  assert.equal(cat.lecciones.length, 19);
  assert.deepEqual(cat.lecciones[18], { slug: 'modelos', numero: 18, titulo: { es: 'Placas reales por modelo', en: 'Real boards by model' } });
  const doc = await client(ctx.app).get('/boards/lineal');
  assert.equal(doc.headers['x-version'], '1');
  assert.match(doc.headers['content-type'], /^application\/json/);
  assert.equal((await ctx.app.inject('/api/v1/boards/lineal')).body, lineal, 'sale tal como se subió');

  // Una versión nueva no se sirve hasta publicarla
  const v2 = lineal.replace('"Fuente lineal de 5 V"', '"Fuente lineal de 5 V (revisada)"');
  assert.equal((await admin.post('/admin/boards', { documento: v2, nota: 'nombre' })).json.version, 2);
  assert.equal((await ctx.app.inject('/api/v1/boards/lineal')).body, lineal);
  const versions = (await admin.get('/admin/boards/lineal/versions')).json;
  assert.deepEqual(versions.versiones.map(v => [v.version, v.nota, v.subidaPor]), [[2, 'nombre', versions.versiones[0].subidaPor], [1, 'primera', versions.versiones[0].subidaPor]]);
  assert.match(versions.versiones[0].subidaPor, /^usuario \d+$/);
  assert.equal((await admin.call('GET', '/admin/boards/lineal/versions/2')).json.ficha.name.es, 'Fuente lineal de 5 V (revisada)');
  assert.equal((await admin.post('/admin/boards/lineal/publish', { version: 3 })).status, 404);
  await admin.post('/admin/boards/lineal/publish', { version: 2 });
  assert.equal((await ctx.app.inject('/api/v1/boards/lineal')).body, v2);

  // Retirar: desaparece en el acto; volver a publicar la devuelve
  assert.equal((await admin.patch('/admin/boards/lineal', { estado: 'retirada' })).json.estado, 'retirada');
  assert.deepEqual((await client(ctx.app).get('/catalog')).json.placas, []);
  assert.equal((await client(ctx.app).get('/boards/lineal')).status, 404);
  await admin.patch('/admin/boards/lineal', { estado: 'publicada' });
  assert.equal((await client(ctx.app).get('/boards/lineal')).status, 200);

  // Plan mínimo: solo los que existen
  assert.equal((await admin.patch('/admin/boards/lineal', { planMinimo: 'oro' })).json.error.codigo, 'plan_desconocido');
  assert.equal((await admin.patch('/admin/boards/lineal', { planMinimo: 'gratuito' })).json.planMinimo, 'gratuito');
  assert.deepEqual((await admin.get('/admin/boards')).json.map(b => [b.slug, b.estado, b.versionPublicada, b.ultimaVersion]), [['lineal', 'publicada', 2, 2]]);
});

test('una placa que no valida no se sube, y dice por qué', { skip }, async () => {
  const bad = await admin.post('/admin/boards', { documento: '{ no es json' });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error.codigo, 'placa_no_valida');
  const doc = JSON.parse(text('transistor'));
  delete doc.faults;
  doc.practice = { title: { es: 'x' }, blocks: [{ kind: 'paragraph', text: { es: '<b>sin laboratorio</b>' } }] };
  const r = await admin.post('/admin/boards', { documento: JSON.stringify(doc) });
  assert.equal(r.json.error.codigo, 'placa_no_valida');
  assert.ok(r.json.error.detalles.some(d => d.mensaje === 'falta el campo «faults»'), JSON.stringify(r.json.error.detalles));
  assert.equal((await admin.get('/admin/boards/transistor/versions')).status, 404);
});

test('una placa grande (más de 64 KB) con su práctica se sube entera', { skip }, async () => {
  const doc = JSON.parse(text('conmutada'));
  const long = n => ({ es: `Párrafo ${n}. ` + 'á'.repeat(3000), en: `Paragraph ${n}. ` + 'a'.repeat(3000) });
  doc.practice = { title: { es: 'Conmutada', en: 'Switch-mode' }, blocks: [{ kind: 'lab' }, ...Array.from({ length: 20 }, (_, i) => ({ kind: 'paragraph', text: long(i) }))] };
  const documento = JSON.stringify(doc, null, 2);
  assert.ok(Buffer.byteLength(documento) > 150_000);
  const r = await admin.post('/admin/boards', { documento });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal((await admin.call('GET', '/admin/boards/conmutada/versions/1')).json.practice.blocks.length, 21);
});

test('intentos: la API decide si acertó, y cada uno ve solo los suyos', { skip }, async () => {
  const doc = JSON.parse(text('transistor'));
  await admin.post('/admin/boards', { documento: text('transistor') });
  await admin.post('/admin/boards/transistor/publish', { version: 1 });
  const [f] = doc.faults;
  const other = doc.parts.find(p => p.k !== f.part).k;
  assert.equal((await client(ctx.app).post('/attempts', { placa: 'transistor', version: 1, averia: f.id, diagnostico: f.part })).status, 401);
  assert.deepEqual((await alumna.post('/attempts', { placa: 'transistor', version: 1, averia: f.id, diagnostico: f.part })).json, { acertado: true });
  assert.deepEqual((await alumna.post('/attempts', { placa: 'transistor', version: 1, averia: f.id, diagnostico: other })).json, { acertado: false });
  assert.deepEqual((await alumna.post('/attempts', { placa: 'transistor', version: 1, averia: f.id, diagnostico: null })).json, { acertado: false });
  assert.equal((await alumna.post('/attempts', { placa: 'transistor', version: 1, averia: 'no_existe' })).status, 404);
  assert.equal((await alumna.post('/attempts', { placa: 'transistor', version: 9, averia: f.id })).status, 404);
  assert.equal((await alumna.post('/attempts', { placa: 'transistor', version: 1, averia: f.id, acertado: true })).json.error.codigo, 'entrada_no_valida');

  const mine = (await alumna.get('/attempts?board=transistor')).json;
  assert.deepEqual(mine.map(a => [a.averia, a.diagnostico, a.acertado, a.reparado]), [[f.id, null, false, true], [f.id, other, false, true], [f.id, f.part, true, true]]);
  assert.deepEqual((await admin.get('/attempts?board=transistor')).json, [], 'los de otra cuenta no se ven');
  assert.equal((await alumna.get('/attempts')).status, 400);
  // Van en la descarga de datos y se borran con la cuenta
  assert.equal((await alumna.get('/me/export')).json.intentos.length, 3);
});
