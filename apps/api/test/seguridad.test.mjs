// Pruebas de la revisión de seguridad: placas no publicadas, enumeración de cuentas, cupo de correos, nombres de los
// borradores, configuración de producción, topes, IPv6, permisos antes del cuerpo, peticiones simultáneas y rol.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { apiConfig } from '../src/config.js';
import { clientNetwork } from '../src/routes/auth.js';
import { account, client, setup, tokenFrom } from './ayuda.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const text = fs.readFileSync(path.join(ROOT, 'apps/web/src/boards/transistor.json'), 'utf8');
const PASSWORD = 'contraseña segura';
const ctx = await setup('seguridad', { limits: { register: 1000, login: 1000, verify: 1000, attemptsKept: 3, export: 2, upload: 4 } });
const skip = ctx.skip ?? false;
let admin;

before(async () => {
  if (skip) return;
  admin = await account(ctx, 'jefa@prueba.es');
  await ctx.db.query("UPDATE users SET role = 'administrador' WHERE email = 'jefa@prueba.es'");
});
after(() => ctx.close?.());

const register = (email, password = PASSWORD) => client(ctx.app).post('/auth/register', { email, password, idioma: 'es', edad: true });
const login = (email, password = PASSWORD, remoteAddress) => ctx.app.inject({
  method: 'POST', url: '/api/v1/auth/login', headers: { origin: 'http://sitio.prueba' }, payload: { email, password }, ...(remoteAddress && { remoteAddress }),
});
const mailsTo = (to, kind) => ctx.outbox.filter(m => m.to === to && (!kind || m.kind === kind));
const wait = async fn => {
  for (let i = 0; i < 200 && !fn(); i++) await new Promise(r => setTimeout(r, 20));
  assert.ok(fn());
};
const statuses = list => list.map(r => r.status ?? r.statusCode).sort();

test('intentos solo en la versión publicada de una placa publicada, con tope por cuenta y placa; el catálogo no enseña borradores', { skip }, async () => {
  const a = await account(ctx, 'intentos@prueba.es');
  const [fault] = JSON.parse(text).faults;
  const attempt = version => a.post('/attempts', { placa: 'transistor', version, averia: fault.id, diagnostico: fault.part });
  await admin.post('/admin/boards', { documento: text });
  assert.equal((await attempt(1)).status, 404, 'borrador');
  await admin.post('/admin/boards/transistor/publish', { version: 1 });
  assert.equal((await attempt(1)).status, 201);

  // Una versión en borrador no se puede usar, y su nombre no sale hasta publicarla
  const doc = JSON.parse(text);
  const before = doc.ficha.name.es;
  doc.ficha.name = { es: 'Nombre sin publicar', en: 'Unpublished name' };
  await admin.post('/admin/boards', { documento: JSON.stringify(doc) });
  assert.equal((await a.get('/catalog')).json.placas[0].nombre.es, before);
  assert.equal((await attempt(2)).status, 404, 'versión en borrador');
  await admin.post('/admin/boards/transistor/publish', { version: 2 });
  assert.deepEqual((await a.get('/catalog')).json.placas[0].nombre, doc.ficha.name);
  assert.equal((await attempt(1)).status, 404, 'versión que ya no es la publicada');

  for (let i = 0; i < 4; i++) assert.equal((await attempt(2)).status, 201);
  const [[{ n }]] = await ctx.db.query("SELECT COUNT(*) AS n FROM fault_attempts a JOIN users u ON u.id = a.user_id WHERE u.email = 'intentos@prueba.es'");
  assert.equal(n, 3, 'se conservan los últimos');

  await admin.patch('/admin/boards/transistor', { estado: 'retirada' });
  assert.equal((await attempt(2)).status, 404, 'retirada');

  assert.deepEqual(statuses([await a.get('/me/export'), await a.get('/me/export'), await a.get('/me/export')]), [200, 200, 429]);
});

test('una cuenta sin verificar responde como una contraseña mala y recibe otro enlace', { skip }, async () => {
  await register('nueva@prueba.es');
  const good = await login('nueva@prueba.es');
  const bad = await login('nueva@prueba.es', 'otra contraseña');
  assert.equal(good.statusCode, 401);
  assert.deepEqual(good.json(), bad.json());
  assert.equal(good.headers['set-cookie'], undefined);
  await wait(() => mailsTo('nueva@prueba.es', 'verificar').length === 2);
  // El primer enlace sigue valiendo
  const first = mailsTo('nueva@prueba.es', 'verificar')[0].link.split('/').pop();
  assert.equal((await client(ctx.app).post('/auth/verify', { token: first, password: PASSWORD })).status, 204);

  // Acertar la contraseña sin verificar no reinicia el contador de fallos
  await register('contador@prueba.es');
  const results = [];
  for (let i = 0; i < 6; i++) results.push(await login('contador@prueba.es'));
  assert.deepEqual(statuses(results), [401, 401, 401, 401, 401, 429]);
});

test('sin cupo de correos, los enlaces enviados siguen valiendo', { skip }, async () => {
  const c = client(ctx.app);
  await register('cupo@prueba.es');
  await c.post('/auth/verify/resend', { email: 'cupo@prueba.es' });
  await c.post('/auth/verify/resend', { email: 'cupo@prueba.es' });
  const token = tokenFrom(ctx.outbox, 'cupo@prueba.es', 'verificar');
  assert.equal((await c.post('/auth/verify/resend', { email: 'cupo@prueba.es' })).status, 202);
  assert.equal(mailsTo('cupo@prueba.es').length, 3);
  assert.equal((await c.post('/auth/verify', { token, password: PASSWORD })).status, 204);

  await account(ctx, 'cupo2@prueba.es');
  await c.post('/auth/password/forgot', { email: 'cupo2@prueba.es' });
  await c.post('/auth/password/forgot', { email: 'cupo2@prueba.es' });
  const reset = tokenFrom(ctx.outbox, 'cupo2@prueba.es', 'contrasena');
  assert.equal((await c.post('/auth/password/forgot', { email: 'cupo2@prueba.es' })).status, 202);
  assert.equal(mailsTo('cupo2@prueba.es').length, 3);
  assert.equal((await c.post('/auth/password/reset', { token: reset, password: 'nueva contraseña' })).status, 200);
});

test('fallos de acceso: en IPv6 cuentan por red /64', { skip }, async () => {
  assert.equal(clientNetwork('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
  assert.equal(clientNetwork('2001:0DB8:1:2::9'), '2001:db8:1:2::/64');
  assert.equal(clientNetwork('2001:db8::1'), '2001:db8:0:0::/64');
  assert.equal(clientNetwork('::ffff:10.0.0.1'), '10.0.0.1');
  assert.equal(clientNetwork('10.0.0.1'), '10.0.0.1');
  await account(ctx, 'seis@prueba.es');
  for (let i = 1; i <= 5; i++) assert.equal((await login('seis@prueba.es', 'equivocada!', `2001:db8:1:2::${i}`)).statusCode, 401);
  assert.equal((await login('seis@prueba.es', PASSWORD, '2001:db8:1:2:ffff::1')).statusCode, 429);
  assert.equal((await login('seis@prueba.es', PASSWORD, '2001:db8:1:3::1')).statusCode, 204);
});

test('sin sesión o sin rol no se llega a leer el cuerpo; la subida de placas tiene límite', { skip }, async () => {
  const alumna = await account(ctx, 'sinrol@prueba.es');
  const broken = { 'content-type': 'application/json' };
  for (const [method, url] of [['post', '/admin/boards'], ['post', '/attempts'], ['patch', '/me'], ['post', '/progress/import']]) {
    assert.equal((await client(ctx.app)[method](url, '{ roto', broken)).status, 401, url);
  }
  assert.equal((await alumna.post('/admin/boards', '{ roto', broken)).status, 403);
  const results = [];
  for (let i = 0; i < 5; i++) results.push(await admin.post('/admin/boards', { documento: '{' }));
  // La prueba de los intentos ya gastó parte del cupo (4 por minuto)
  assert.equal(results.at(-1).status, 429);
});

test('peticiones a la vez no pasan del límite de contraseñas', { skip }, async () => {
  const a = await account(ctx, 'avez@prueba.es');
  const change = () => a.patch('/me', { contrasenaActual: 'equivocada!', contrasenaNueva: 'nueva contraseña' });
  const changes = await Promise.all(Array.from({ length: 12 }, change));
  assert.equal(changes.filter(r => r.status === 403).length, 5);
  assert.equal(changes.filter(r => r.status === 429).length, 7);

  await register('avez2@prueba.es');
  const token = tokenFrom(ctx.outbox, 'avez2@prueba.es', 'verificar');
  const checks = await Promise.all(Array.from({ length: 12 }, () => client(ctx.app).post('/auth/verify', { token, password: 'equivocada!' })));
  assert.equal(checks.filter(r => r.status === 403).length, 5);
  assert.equal(checks.filter(r => r.status === 429).length, 7);
});

test('cambiar la contraseña renueva el token de la sesión', { skip }, async () => {
  const a = await account(ctx, 'token@prueba.es');
  const old = a.cookie;
  assert.equal((await a.patch('/me', { contrasenaActual: PASSWORD, contrasenaNueva: 'nueva contraseña' })).status, 200);
  assert.notEqual(a.cookie, old);
  assert.equal((await a.get('/me')).status, 200);
  const robbed = client(ctx.app);
  robbed.cookie = old;
  assert.equal((await robbed.get('/me')).status, 401);
});

test('tools/admin.mjs no da el rol a una cuenta sin verificar', { skip }, async () => {
  await register('sinverificar@prueba.es');
  const run = email => promisify(execFile)(process.execPath, [path.join(ROOT, 'tools/admin.mjs'), email],
    { env: { ...process.env, DB_NAME: ctx.app.config.db.database } });
  await assert.rejects(run('sinverificar@prueba.es'), e => /no ha confirmado/.test(e.stderr));
  const role = async email => (await ctx.db.query('SELECT role FROM users WHERE email = ?', [email]))[0][0].role;
  assert.equal(await role('sinverificar@prueba.es'), 'alumno');
  await account(ctx, 'verificada@prueba.es');
  await run('verificada@prueba.es');
  assert.equal(await role('verificada@prueba.es'), 'administrador');
});

test('producción: no arranca con una configuración insegura', () => {
  const good = {
    NODE_ENV: 'production', API_ORIGENES: 'https://www.ejemplo.org', API_URL_SITIO: 'https://www.ejemplo.org',
    MAIL: 'brevo', BREVO_API_KEY: 'clave-de-prueba', API_COOKIE_SEGURA: '', API_PROXY: '1',
  };
  const saved = { ...process.env };
  const load = change => {
    Object.assign(process.env, good, change);
    return apiConfig();
  };
  try {
    assert.equal(load({}).secureCookie, true);
    assert.equal(load({ MAIL: '' }).mail.transport, 'brevo');
    for (const [change, message] of [
      [{ API_URL_SITIO: '' }, /API_URL_SITIO/], [{ API_URL_SITIO: 'http://www.ejemplo.org' }, /API_URL_SITIO/],
      [{ API_URL_SITIO: 'https://localhost' }, /API_URL_SITIO/], [{ API_URL_SITIO: 'https://192.168.1.2' }, /API_URL_SITIO/],
      [{ MAIL: 'archivo' }, /MAIL/], [{ MAIL: 'memoria' }, /MAIL/], [{ API_COOKIE_SEGURA: '0' }, /cookie/],
      [{ BREVO_API_KEY: '' }, /BREVO_API_KEY/], [{ API_PROXY: '' }, /API_PROXY/],
    ]) assert.throws(() => load(change), message, JSON.stringify(change));
    // Fuera de producción no se exige nada
    load({ NODE_ENV: 'test', API_URL_SITIO: '', MAIL: 'archivo', API_PROXY: '' });
  } finally {
    for (const k of Object.keys(good)) if (k in saved) process.env[k] = saved[k]; else delete process.env[k];
  }
});
