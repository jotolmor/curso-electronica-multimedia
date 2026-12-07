// Subida y descarga de placas en la base de datos. Usa una base aparte, curso_pruebas, que crea y borra.
// Sin servidor (XAMPP parado) se omite; con DB_EXIGIR=1, como en GitHub Actions, falla.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import mysql from 'mysql2/promise';
import { connect, createSchema, dbConfig, documentHash, downloadBoard, migrations, uploadBoard } from '@curso/db';

const ROOT = path.resolve(import.meta.dirname, '..');
const NAME = 'curso_pruebas';
const config = dbConfig({ database: NAME });
const minima = fs.readFileSync(path.join(ROOT, 'packages/board-schema/test/minima.json'), 'utf8');
const run = (tool, args) => promisify(execFile)(process.execPath, [path.join(ROOT, 'tools', tool), ...args],
  { env: { ...process.env, DB_NAME: NAME } });

let server = null;
try {
  const { database, ...rest } = config;
  server = await mysql.createConnection(rest);
} catch (e) {
  if (process.env.DB_EXIGIR) throw new Error('No hay servidor de base de datos: ' + e.code);
}
const skip = server ? false : 'sin servidor de base de datos (arranca MySQL en XAMPP)';
let conn;

before(async () => {
  if (!server) return;
  await server.query(`DROP DATABASE IF EXISTS ${NAME}`);
  assert.deepEqual(await createSchema(config), migrations().map(m => m.name));
  assert.deepEqual(await createSchema(config), [], 'la segunda vez no aplica nada');
  conn = await connect(config);
});
after(async () => {
  await conn?.end();
  if (server) {
    await server.query(`DROP DATABASE IF EXISTS ${NAME}`);
    await server.end();
  }
});

test('migraciones: todas apuntadas, y la base de antes de las migraciones se pone al día', { skip }, async () => {
  const [rows] = await conn.query('SELECT version, name FROM schema_migrations ORDER BY version');
  assert.deepEqual(rows.map(r => r.name), migrations().map(m => m.name));
  // Una base creada en la fase 2 tenía las tablas de la 001 sin schema_migrations
  const old = dbConfig({ database: NAME + '_antigua' });
  await server.query(`DROP DATABASE IF EXISTS ${old.database}`);
  await server.query(`CREATE DATABASE ${old.database}`);
  const c = await connect(old);
  for (const q of migrations()[0].sql.replace(/--.*$/gm, '').split(';')) if (q.trim()) await c.query(q);
  await c.end();
  assert.deepEqual(await createSchema(old), migrations().map(m => m.name));
  await server.query(`DROP DATABASE ${old.database}`);
});

test('subir: versión nueva solo si cambia el contenido', { skip }, async () => {
  assert.deepEqual(await uploadBoard(conn, minima, { note: 'primera', by: 'pruebas' }), { slug: 'minima', version: 1, unchanged: false });
  assert.deepEqual(await uploadBoard(conn, minima), { slug: 'minima', version: 1, unchanged: true });
  // El mismo contenido con otro formato y otro orden de claves no es una versión nueva
  const doc = JSON.parse(minima);
  const reordered = Object.fromEntries(Object.entries(doc).reverse());
  assert.equal(documentHash(reordered), documentHash(doc));
  assert.equal((await uploadBoard(conn, JSON.stringify(reordered, null, 2))).unchanged, true);
  // Un cambio sí
  doc.ficha.name.es = 'Placa mínima cambiada';
  const v2 = JSON.stringify(doc, null, 2) + '\n';
  assert.deepEqual(await uploadBoard(conn, v2, { note: 'nombre' }), { slug: 'minima', version: 2, unchanged: false });
  const [[board]] = await conn.query("SELECT name_es, status, min_plan FROM boards WHERE slug = 'minima'");
  assert.deepEqual(board, { name_es: 'Placa mínima cambiada', status: 'borrador', min_plan: 'gratuito' });
  const [[row]] = await conn.query("SELECT uploaded_by, note FROM board_versions WHERE version = 1");
  assert.deepEqual(row, { uploaded_by: 'pruebas', note: 'primera' });
  // Volver al contenido de la versión 1 es una versión nueva, la 3
  assert.equal((await uploadBoard(conn, minima)).version, 3);
});

test('descargar: el documento sale tal como entró', { skip }, async () => {
  assert.equal((await downloadBoard(conn, 'minima', 1)).document, minima);
  const last = await downloadBoard(conn, 'minima');
  assert.equal(last.version, 3);
  assert.equal(last.document, minima);
  assert.match((await downloadBoard(conn, 'minima', 2)).document, /Placa mínima cambiada/);
  await assert.rejects(downloadBoard(conn, 'minima', 9), /no tiene versión 9/);
  await assert.rejects(downloadBoard(conn, 'no-existe'), /No hay ninguna placa/);
  // Textos con acentos, símbolos y emoji, y números con muchos decimales, sin cambios
  const doc = JSON.parse(minima);
  doc.ficha.name.es = 'Ω µF ± ≥ 😀 «»';
  doc.size = [10.123456789012345, 0.1];
  const text = JSON.stringify(doc);
  await uploadBoard(conn, text);
  assert.equal((await downloadBoard(conn, 'minima')).document, text);
});

test('un documento que no pasa el validador no se guarda', { skip }, async () => {
  const [[before]] = await conn.query('SELECT COUNT(*) AS n FROM board_versions');
  await assert.rejects(uploadBoard(conn, '{"schema": 1'), /no es JSON/);
  const bad = JSON.parse(minima);
  delete bad.faults;
  await assert.rejects(uploadBoard(conn, JSON.stringify(bad)), /no pasa el validador[\s\S]*faults/);
  const [[after]] = await conn.query('SELECT COUNT(*) AS n FROM board_versions');
  assert.equal(after.n, before.n);
  // La propia tabla tampoco admite texto que no sea JSON
  await assert.rejects(conn.query("INSERT INTO board_versions (board_id, version, document, hash) SELECT id, 99, 'no es json', REPEAT('0', 64) FROM boards LIMIT 1"));
});

test('herramientas de línea de órdenes', { skip }, async () => {
  const dir = fs.mkdtempSync(path.join(ROOT, 'node_modules/.tmp-db-'));
  try {
    const file = path.join(dir, 'placa.json');
    const doc = JSON.parse(minima);
    doc.id = 'minima-cli';
    fs.writeFileSync(file, JSON.stringify(doc));
    assert.match((await run('board-upload.mjs', [file, '--nota', 'desde la consola'])).stdout, /minima-cli: guardada la versión 1/);
    assert.match((await run('board-upload.mjs', [file, '--nota', 'otra vez'])).stdout, /igual que la versión 1, no se sube nada/);
    assert.equal((await run('board-download.mjs', ['minima-cli', '--version', '1'])).stdout, fs.readFileSync(file, 'utf8'));
    await assert.rejects(run('board-download.mjs', ['minima-cli', '--version', '7']), e => /no tiene versión 7/.test(e.stderr) && e.code === 1);
    await assert.rejects(run('board-upload.mjs', []), e => e.code === 2);
    // Los errores no muestran la contraseña
    const wrong = await promisify(execFile)(process.execPath, [path.join(ROOT, 'tools/board-download.mjs'), 'minima'],
      { env: { ...process.env, DB_NAME: NAME, DB_USER: 'nadie', DB_PASSWORD: 'clave-secreta-de-prueba' } }).catch(e => e);
    assert.equal(wrong.code, 1);
    assert.doesNotMatch(wrong.stderr + wrong.stdout, /clave-secreta-de-prueba/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
