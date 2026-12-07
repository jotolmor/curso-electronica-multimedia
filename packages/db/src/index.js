// Base de datos: conexión, migraciones (db/migraciones) y versiones de las placas. MariaDB 10.11 y MySQL 8.
// Las fechas se guardan en UTC: cada conexión fija time_zone = '+00:00'.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { validate } from '@curso/board-schema';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const MIGRATIONS = path.join(ROOT, 'db/migraciones');

/* Lee .env (en la raíz del proyecto), que git ignora; las variables de entorno que ya existan mandan */
export function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (fs.existsSync(file)) process.loadEnvFile(file);
  return process.env;
}

/* Credenciales de .env (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME). Nunca se escriben en pantalla. */
export function dbConfig(overrides = {}) {
  const e = loadEnv();
  return {
    host: e.DB_HOST || '127.0.0.1',
    port: Number(e.DB_PORT || 3306),
    user: e.DB_USER || 'root',
    password: e.DB_PASSWORD ?? '',
    database: e.DB_NAME || 'curso_electronica',
    ...overrides,
  };
}

const OPTIONS = { charset: 'utf8mb4', timezone: 'Z', dateStrings: false };

export async function connect(config = dbConfig()) {
  const conn = await mysql.createConnection({ ...config, ...OPTIONS, multipleStatements: false });
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

/* Conjunto de conexiones para la API */
export function createPool(config = dbConfig()) {
  const pool = mysql.createPool({ ...config, ...OPTIONS, multipleStatements: false, connectionLimit: 10 });
  pool.pool.on('connection', c => c.query("SET time_zone = '+00:00'"));
  return pool;
}

/* Migraciones en orden: db/migraciones/NNN-nombre.sql */
export const migrations = () => fs.readdirSync(MIGRATIONS).filter(f => /^\d{3}-[\w-]+\.sql$/.test(f)).sort()
  .map(f => ({ version: Number(f.slice(0, 3)), name: f, sql: fs.readFileSync(path.join(MIGRATIONS, f), 'utf8') }));

/* Crea la base (si el usuario puede) y aplica las migraciones que falten, apuntándolas en schema_migrations.
   Devuelve los nombres de las aplicadas. Un bloqueo con nombre impide que dos procesos migren a la vez. */
export async function createSchema(config = dbConfig()) {
  const { database, ...server } = config;
  if (!/^\w+$/.test(database)) throw new Error('DB_NAME solo puede llevar letras, números y _');
  const conn = await mysql.createConnection({ ...server, ...OPTIONS, multipleStatements: true });
  const applied = [];
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
    await conn.query("SET time_zone = '+00:00'");
    const [[{ locked }]] = await conn.query('SELECT GET_LOCK(?, 60) AS locked', [`migraciones_${database}`]);
    if (!locked) throw new Error('Otro proceso está aplicando las migraciones');
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version    INT UNSIGNED NOT NULL,
      name       VARCHAR(200) NOT NULL,
      applied_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (version)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    const [rows] = await conn.query('SELECT version FROM schema_migrations');
    const done = new Set(rows.map(r => r.version));
    for (const m of migrations()) {
      if (done.has(m.version)) continue;
      // Las órdenes de tablas no van en transacción en MySQL: si una migración falla a medias, hay que arreglarla a mano
      try { await conn.query(m.sql); } catch (e) { throw new Error(`Migración ${m.name}: ${dbError(e)}`); }
      await conn.query('INSERT INTO schema_migrations (version, name) VALUES (?, ?)', [m.version, m.name]);
      applied.push(m.name);
    }
    await conn.query('SELECT RELEASE_LOCK(?)', [`migraciones_${database}`]);
  } finally {
    await conn.end();
  }
  return applied;
}

/* Mismo contenido, mismo hash: no cuentan el orden de las claves ni los espacios */
const canonical = v => (Array.isArray(v) ? '[' + v.map(canonical).join(',') + ']'
  : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}'
    : JSON.stringify(v));
export const documentHash = doc => crypto.createHash('sha256').update(canonical(doc)).digest('hex');

/* Valida el documento (texto JSON) y lo guarda como versión nueva de su placa. Si es igual que la última versión,
   no guarda nada. Devuelve { slug, version, unchanged }. */
export async function uploadBoard(conn, text, { note = null, by = null } = {}) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new Error('El documento no es JSON: ' + e.message); }
  const { ok, errors } = validate(doc);
  if (!ok) throw new Error('El documento no pasa el validador:\n' + errors.slice(0, 20).map(e => `  ${e.path}: ${e.message}`).join('\n'));
  const hash = documentHash(doc);
  await conn.beginTransaction();
  try {
    const name = doc.ficha.name;
    // Con una versión ya publicada, el nombre no cambia al subir otra (sale en el catálogo): cambia al publicarla
    await conn.execute(
      `INSERT INTO boards (slug, name_es, name_en) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE
         name_es = IF(published_version IS NULL, VALUES(name_es), name_es), name_en = IF(published_version IS NULL, VALUES(name_en), name_en)`,
      [doc.id, name.es, name.en ?? null]);
    const [[board]] = await conn.execute('SELECT id FROM boards WHERE slug = ? FOR UPDATE', [doc.id]);
    const [[last]] = await conn.execute('SELECT version, hash FROM board_versions WHERE board_id = ? ORDER BY version DESC LIMIT 1', [board.id]);
    if (last?.hash === hash) {
      await conn.rollback();
      return { slug: doc.id, version: last.version, unchanged: true };
    }
    const version = (last?.version ?? 0) + 1;
    await conn.execute(
      'INSERT INTO board_versions (board_id, version, document, hash, uploaded_by, note) VALUES (?, ?, ?, ?, ?, ?)',
      [board.id, version, text, hash, by, note]);
    await conn.commit();
    return { slug: doc.id, version, unchanged: false };
  } catch (e) {
    await conn.rollback();
    throw e;
  }
}

/* Documento guardado, tal como se subió. Sin versión, la última. */
export async function downloadBoard(conn, slug, version) {
  const [rows] = await conn.execute(
    'SELECT v.version, v.document FROM board_versions v JOIN boards b ON b.id = v.board_id WHERE b.slug = ?'
    + (version ? ' AND v.version = ?' : '') + ' ORDER BY v.version DESC LIMIT 1',
    version ? [slug, version] : [slug]);
  if (!rows.length) throw new Error(version ? `La placa «${slug}» no tiene versión ${version}` : `No hay ninguna placa «${slug}»`);
  return rows[0];
}

/* Mensaje de un error de conexión sin datos de acceso */
export const dbError = e => (e.code ? `${e.code}: ${e.sqlMessage ?? e.message}` : e.message);

/* Lecciones del sitio (apps/web/src/lessons): slug (id de la sección), posición y título en cada idioma */
export function courseLessons() {
  const dir = lang => path.join(ROOT, 'apps/web/src/lessons', lang);
  const read = (lang, file) => {
    const f = path.join(dir(lang), file);
    if (!fs.existsSync(f)) return {};
    const html = fs.readFileSync(f, 'utf8');
    return { slug: /<section class="mod" id="([\w-]+)"/.exec(html)?.[1], title: /<h[12]>([^<]+)<\/h[12]>/.exec(html)?.[1]?.trim() };
  };
  return fs.readdirSync(dir('es')).filter(f => /^\d\d-[\w-]+\.html$/.test(f)).sort().map(f => {
    const es = read('es', f);
    if (!es.slug || !es.title) throw new Error(`La lección ${f} no tiene <section class="mod" id> o título (<h1> o <h2>)`);
    return { slug: es.slug, position: Number(f.slice(0, 2)), title_es: es.title, title_en: read('en', f).title ?? null };
  });
}

/* Pone la tabla lessons igual que las lecciones del sitio. No borra las que ya no están: el progreso guardado se queda. */
export async function syncLessons(conn) {
  const lessons = courseLessons();
  for (const l of lessons) {
    await conn.execute(
      `INSERT INTO lessons (slug, position, title_es, title_en) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE position = VALUES(position), title_es = VALUES(title_es), title_en = VALUES(title_en)`,
      [l.slug, l.position, l.title_es, l.title_en]);
  }
  return lessons;
}
