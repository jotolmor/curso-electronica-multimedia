// Administración de las placas: subir versiones, verlas, publicar una, retirar o volver a publicar y plan mínimo.
// Todas exigen sesión de administrador (rol «administrador» en users; se da con tools/admin.mjs).
import { uploadBoard } from '@curso/db';
import { validate } from '@curso/board-schema';
import { ApiError } from '../errors.js';
import { requireAdmin } from '../lib/sessions.js';
import { slug } from './boards.js';

const iso = d => (d ? d.toISOString() : null);
const params = { params: { type: 'object', properties: { slug } } };
const MAX_DOCUMENT = 2 * 1024 * 1024;

export default async function admin(app) {
  const { db } = app;
  // En onRequest: sin permiso no se llega a leer el cuerpo
  app.addHook('onRequest', requireAdmin);

  async function boardOf(s) {
    const [[b]] = await db.execute(
      `SELECT b.*, (SELECT MAX(version) FROM board_versions v WHERE v.board_id = b.id) AS last_version
         FROM boards b WHERE b.slug = ?`, [s]);
    if (!b) throw new ApiError(404, 'no_encontrado', 'No existe esa placa.');
    return b;
  }
  const summary = b => ({
    slug: b.slug, nombre: { es: b.name_es, en: b.name_en }, estado: b.status, versionPublicada: b.published_version,
    ultimaVersion: b.last_version, planMinimo: b.min_plan, actualizada: iso(b.updated_at),
  });

  app.get('/admin/boards', async () => {
    const [rows] = await db.query(
      `SELECT b.*, (SELECT MAX(version) FROM board_versions v WHERE v.board_id = b.id) AS last_version FROM boards b ORDER BY b.id`);
    return rows.map(summary);
  });

  /* Sube una versión nueva. documento: el texto JSON de la placa, tal como se guardará. Una placa nueva queda en borrador. */
  app.post('/admin/boards', {
    bodyLimit: MAX_DOCUMENT + 4096,
    config: { rateLimit: { max: app.config.limits?.upload ?? 30, timeWindow: '1 minute' } },
    schema: {
      body: {
        type: 'object', additionalProperties: false, required: ['documento'],
        properties: { documento: { type: 'string', maxLength: MAX_DOCUMENT }, nota: { type: 'string', maxLength: 500 } },
      },
    },
  }, async (request, reply) => {
    const { documento, nota } = request.body;
    let doc;
    try {
      doc = JSON.parse(documento);
    } catch (e) {
      throw new ApiError(400, 'placa_no_valida', 'El documento no es JSON.', [{ ruta: '(raíz)', mensaje: e.message }]);
    }
    const { ok, errors } = validate(doc);
    if (!ok) {
      throw new ApiError(400, 'placa_no_valida', 'La placa no pasa el validador.', errors.slice(0, 50).map(e => ({ ruta: e.path, mensaje: e.message })));
    }
    const conn = await db.getConnection();
    try {
      const r = await uploadBoard(conn, documento, { note: nota?.trim() || null, by: `usuario ${request.user.id}` });
      reply.code(r.unchanged ? 200 : 201).send({ slug: r.slug, version: r.version, sinCambios: r.unchanged });
    } finally {
      conn.release();
    }
  });

  app.get('/admin/boards/:slug/versions', { schema: params }, async request => {
    const b = await boardOf(request.params.slug);
    const [rows] = await db.execute(
      'SELECT version, hash, note, uploaded_by, created_at, CHAR_LENGTH(document) AS size FROM board_versions WHERE board_id = ? ORDER BY version DESC', [b.id]);
    return {
      placa: summary(b),
      versiones: rows.map(v => ({ version: v.version, huella: v.hash, nota: v.note, subidaPor: v.uploaded_by, creada: iso(v.created_at), caracteres: Number(v.size) })),
    };
  });

  /* Documento de una versión, para descargarlo o probarlo */
  app.get('/admin/boards/:slug/versions/:version', {
    schema: { params: { type: 'object', properties: { slug, version: { type: 'integer', minimum: 1 } } } },
  }, async (request, reply) => {
    const b = await boardOf(request.params.slug);
    const [[v]] = await db.execute('SELECT document FROM board_versions WHERE board_id = ? AND version = ?', [b.id, request.params.version]);
    if (!v) throw new ApiError(404, 'no_encontrado', 'No existe esa versión.');
    reply.type('application/json; charset=utf-8').send(v.document);
  });

  /* Publica una versión: desde ese momento es la que se sirve */
  app.post('/admin/boards/:slug/publish', {
    schema: { ...params, body: { type: 'object', additionalProperties: false, required: ['version'], properties: { version: { type: 'integer', minimum: 1 } } } },
  }, async request => {
    const b = await boardOf(request.params.slug);
    const [[v]] = await db.execute('SELECT version, document FROM board_versions WHERE board_id = ? AND version = ?', [b.id, request.body.version]);
    if (!v) throw new ApiError(404, 'no_encontrado', 'No existe esa versión.');
    // El nombre del catálogo es el de la versión publicada
    const { name } = JSON.parse(v.document).ficha;
    await db.execute("UPDATE boards SET published_version = ?, status = 'publicada', name_es = ?, name_en = ? WHERE id = ?",
      [v.version, name.es, name.en ?? null, b.id]);
    return summary(await boardOf(b.slug));
  });

  /* Estado (borrador, publicada, retirada) y plan mínimo */
  app.patch('/admin/boards/:slug', {
    schema: {
      ...params,
      body: {
        type: 'object', additionalProperties: false, minProperties: 1,
        properties: { estado: { enum: ['borrador', 'publicada', 'retirada'] }, planMinimo: { type: 'string', maxLength: 32 } },
      },
    },
  }, async request => {
    const b = await boardOf(request.params.slug);
    const { estado, planMinimo } = request.body;
    if (estado === 'publicada' && !b.published_version) {
      throw new ApiError(409, 'sin_version_publicada', 'Antes de publicarla, elige qué versión se publica.');
    }
    if (planMinimo !== undefined) {
      const [[plan]] = await db.execute('SELECT slug FROM plans WHERE slug = ?', [planMinimo]);
      if (!plan) throw new ApiError(400, 'plan_desconocido', 'No existe ese plan.');
      await db.execute('UPDATE boards SET min_plan = ? WHERE id = ?', [planMinimo, b.id]);
    }
    if (estado) await db.execute('UPDATE boards SET status = ? WHERE id = ?', [estado, b.id]);
    return summary(await boardOf(b.slug));
  });
}
