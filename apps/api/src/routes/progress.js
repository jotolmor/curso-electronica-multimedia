// Progreso de las lecciones. Al importar el del navegador, gana la unión: lo completado en cualquiera de los dos queda
// completado.
import { ApiError } from '../errors.js';
import { requireUser } from '../lib/sessions.js';

const slug = { type: 'string', pattern: '^[\\w-]{1,64}$' };

export default async function progress(app) {
  const { db } = app;
  app.addHook('preHandler', requireUser);

  async function current(userId) {
    const [rows] = await db.execute('SELECT lesson_slug, completed_at FROM lesson_progress WHERE user_id = ? AND completed = 1', [userId]);
    return { lecciones: Object.fromEntries(rows.map(r => [r.lesson_slug, { completada: true, fecha: r.completed_at?.toISOString() ?? null }])) };
  }

  app.get('/progress', async request => current(request.user.id));

  app.put('/progress/lessons/:slug', {
    schema: {
      params: { type: 'object', properties: { slug } },
      body: { type: 'object', additionalProperties: false, required: ['completada'], properties: { completada: { type: 'boolean' } } },
    },
  }, async (request, reply) => {
    const done = request.body.completada;
    try {
      await db.execute(
        `INSERT INTO lesson_progress (user_id, lesson_slug, completed, completed_at) VALUES (?, ?, ?, IF(?, UTC_TIMESTAMP(), NULL))
         ON DUPLICATE KEY UPDATE completed = VALUES(completed), completed_at = IF(VALUES(completed), COALESCE(completed_at, UTC_TIMESTAMP()), NULL)`,
        [request.user.id, request.params.slug, done, done]);
    } catch (e) {
      if (e.code === 'ER_NO_REFERENCED_ROW_2') throw new ApiError(404, 'leccion_desconocida', 'No existe esa lección.');
      throw e;
    }
    reply.code(204).send();
  });

  /* Lecciones completadas en el navegador ({ lecciones: { slug: true } }, como la clave curso-elec). Las que no existen
     se ignoran: el navegador puede guardar lecciones de versiones anteriores del curso. */
  app.post('/progress/import', {
    schema: {
      body: {
        type: 'object', additionalProperties: false, required: ['lecciones'],
        properties: { lecciones: { type: 'object', maxProperties: 200, propertyNames: slug, additionalProperties: { type: 'boolean' } } },
      },
    },
  }, async request => {
    const done = Object.keys(request.body.lecciones).filter(k => request.body.lecciones[k]);
    if (done.length) {
      const [known] = await db.query('SELECT slug FROM lessons WHERE slug IN (?)', [done]);
      for (const { slug: s } of known) {
        await db.execute(
          `INSERT INTO lesson_progress (user_id, lesson_slug, completed, completed_at) VALUES (?, ?, 1, UTC_TIMESTAMP())
           ON DUPLICATE KEY UPDATE completed_at = IF(completed, completed_at, UTC_TIMESTAMP()), completed = 1`,
          [request.user.id, s]);
      }
    }
    return current(request.user.id);
  });
}
