// Catálogo, placas publicadas e intentos de diagnóstico. Una placa en borrador o retirada no existe para el público:
// retirarla desde el panel la quita al instante, sin desplegar nada.
import { ApiError } from '../errors.js';
import { requireUser } from '../lib/sessions.js';

export const slug = { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', maxLength: 64 };
const key = { type: 'string', pattern: '^[a-z][a-z0-9_]*$', maxLength: 32 };
const iso = d => (d ? d.toISOString() : null);

export default async function boards(app) {
  const { db } = app;
  const kept = app.config.limits?.attemptsKept ?? 500;

  app.get('/catalog', async () => {
    const [lessons] = await db.query('SELECT slug, position, title_es, title_en FROM lessons ORDER BY position');
    const [list] = await db.query(
      `SELECT slug, name_es, name_en, published_version, min_plan FROM boards
        WHERE status = 'publicada' AND published_version IS NOT NULL ORDER BY id`);
    return {
      lecciones: lessons.map(l => ({ slug: l.slug, numero: l.position, titulo: { es: l.title_es, en: l.title_en } })),
      placas: list.map(b => ({ slug: b.slug, nombre: { es: b.name_es, en: b.name_en }, version: b.published_version, planMinimo: b.min_plan })),
    };
  });

  /* El documento de la versión publicada, tal como se subió */
  app.get('/boards/:slug', { schema: { params: { type: 'object', properties: { slug } } } }, async (request, reply) => {
    const [[row]] = await db.execute(
      `SELECT v.document, v.version FROM boards b JOIN board_versions v ON v.board_id = b.id AND v.version = b.published_version
        WHERE b.slug = ? AND b.status = 'publicada'`, [request.params.slug]);
    if (!row) throw new ApiError(404, 'no_encontrado', 'No existe esa placa.');
    reply.header('x-version', String(row.version)).type('application/json; charset=utf-8').send(row.document);
  });

  /* Intentos: cada avería reparada en un laboratorio, con sesión. Si acertó lo decide la API con el documento de esa
     versión: el componente elegido es el de la avería. */
  app.register(async own => {
    own.addHook('onRequest', requireUser);

    own.post('/attempts', {
      config: { rateLimit: { max: 120, timeWindow: '1 minute' } },
      schema: {
        body: {
          type: 'object', additionalProperties: false, required: ['placa', 'version', 'averia'],
          properties: {
            placa: slug, version: { type: 'integer', minimum: 1 }, averia: key, diagnostico: { anyOf: [key, { type: 'null' }] },
          },
        },
      },
    }, async (request, reply) => {
      const b = request.body;
      // Solo la versión publicada: un borrador o una placa retirada no existen para el público
      const [[row]] = await db.execute(
        `SELECT b.id, v.document FROM boards b JOIN board_versions v ON v.board_id = b.id AND v.version = b.published_version
          WHERE b.slug = ? AND v.version = ? AND b.status = 'publicada'`, [b.placa, b.version]);
      const fault = row && JSON.parse(row.document).faults.find(f => f.id === b.averia);
      if (!fault) throw new ApiError(404, 'no_encontrado', 'No existe esa avería en esa versión de la placa.');
      const correct = (b.diagnostico ?? null) === fault.part;
      await db.execute(
        'INSERT INTO fault_attempts (user_id, board_id, board_version, fault_id, diagnosis, correct, repaired) VALUES (?, ?, ?, ?, ?, ?, 1)',
        [request.user.id, row.id, b.version, b.averia, b.diagnostico ?? null, correct]);
      // Por cuenta y placa se conservan los últimos: la tabla no crece sin fin
      await db.query(
        `DELETE FROM fault_attempts WHERE user_id = ? AND board_id = ? AND id < (SELECT id FROM
           (SELECT id FROM fault_attempts WHERE user_id = ? AND board_id = ? ORDER BY id DESC LIMIT 1 OFFSET ?) AS oldest_kept)`,
        [request.user.id, row.id, request.user.id, row.id, kept - 1]);
      reply.code(201).send({ acertado: correct });
    });

    own.get('/attempts', {
      schema: { querystring: { type: 'object', additionalProperties: false, required: ['board'], properties: { board: slug } } },
    }, async request => {
      const [rows] = await db.execute(
        `SELECT a.board_version, a.fault_id, a.diagnosis, a.correct, a.repaired, a.created_at
           FROM fault_attempts a JOIN boards b ON b.id = a.board_id
          WHERE a.user_id = ? AND b.slug = ? ORDER BY a.id DESC LIMIT 200`, [request.user.id, request.query.board]);
      return rows.map(r => ({
        version: r.board_version, averia: r.fault_id, diagnostico: r.diagnosis, acertado: !!r.correct, reparado: !!r.repaired, fecha: iso(r.created_at),
      }));
    });
  });
}
