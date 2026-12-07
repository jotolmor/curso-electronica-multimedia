// Perfil y derechos sobre los datos: ver, cambiar, descargar todo y borrar la cuenta; sesiones abiertas.
// El usuario siempre sale de la sesión, nunca de la petición.
import { ApiError } from '../errors.js';
import { hashPassword, verifyPassword } from '../lib/secrets.js';
import { clearCookie, profile, renewSession, requireUser } from '../lib/sessions.js';
import { failureCounter, lang, password } from './auth.js';

const iso = d => (d ? d.toISOString() : null);

export default async function me(app) {
  const { db } = app;
  app.addHook('onRequest', requireUser);
  // Con una sesión robada no se pueden probar contraseñas sin fin: 5 fallos cada 15 minutos por cuenta
  const failures = failureCounter(5, 15 * 60 * 1000);

  async function checkPassword(userId, given) {
    if (failures.blocked(userId)) throw new ApiError(429, 'demasiados_intentos', 'Demasiados intentos. Prueba dentro de 15 minutos.');
    failures.fail(userId); // antes de comprobar, para que varias peticiones a la vez no pasen del límite
    const [[u]] = await db.execute('SELECT password_hash FROM users WHERE id = ?', [userId]);
    if (await verifyPassword(given ?? '', u.password_hash)) return void failures.clear(userId);
    throw new ApiError(403, 'contrasena_incorrecta', 'La contraseña actual no es correcta.');
  }

  app.get('/me', async request => {
    const [[u]] = await db.execute('SELECT * FROM users WHERE id = ?', [request.user.id]);
    return profile(u);
  });

  app.patch('/me', {
    config: { rateLimit: { max: 20, timeWindow: '15 minutes' } },
    schema: {
      body: {
        type: 'object', additionalProperties: false, minProperties: 1,
        properties: {
          nombre: { type: ['string', 'null'], maxLength: 80 }, idioma: lang,
          contrasenaActual: { type: 'string', maxLength: 200 }, contrasenaNueva: password,
        },
        dependencies: { contrasenaNueva: ['contrasenaActual'] },
      },
    },
  }, async (request, reply) => {
    const b = request.body;
    const id = request.user.id;
    if (b.contrasenaNueva) {
      await checkPassword(id, b.contrasenaActual);
      await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [await hashPassword(b.contrasenaNueva), id]);
      // Las demás sesiones se cierran; esta sigue, con un token nuevo
      await db.execute('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [id, request.user.session_id]);
      await renewSession(app, reply, request.user.session_id);
      await db.execute("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'contrasena'", [id]);
    }
    if ('nombre' in b) await db.execute('UPDATE users SET display_name = ? WHERE id = ?', [b.nombre?.trim() || null, id]);
    if (b.idioma) await db.execute('UPDATE users SET lang = ? WHERE id = ?', [b.idioma, id]);
    const [[u]] = await db.execute('SELECT * FROM users WHERE id = ?', [id]);
    return profile(u);
  });

  /* Borra la cuenta y todo lo suyo (sesiones, enlaces, progreso, intentos: ON DELETE CASCADE) */
  app.delete('/me', {
    config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    schema: { body: { type: 'object', additionalProperties: false, required: ['contrasena'], properties: { contrasena: { type: 'string', maxLength: 200 } } } },
  }, async (request, reply) => {
    await checkPassword(request.user.id, request.body.contrasena);
    await db.execute('DELETE FROM users WHERE id = ?', [request.user.id]);
    clearCookie(app, reply);
    reply.code(204).send();
  });

  /* Todo lo que hay de la cuenta, menos el hash de la contraseña y los de los tokens */
  app.get('/me/export', { config: { rateLimit: { max: app.config.limits?.export ?? 10, timeWindow: '15 minutes' } } }, async (request, reply) => {
    const id = request.user.id;
    const [[u]] = await db.execute('SELECT * FROM users WHERE id = ?', [id]);
    const [sessions] = await db.execute('SELECT device, created_at, last_used_at, expires_at FROM sessions WHERE user_id = ? ORDER BY id', [id]);
    const [progress] = await db.execute('SELECT lesson_slug, completed, completed_at, answers, updated_at FROM lesson_progress WHERE user_id = ? ORDER BY lesson_slug', [id]);
    const [attempts] = await db.execute(
      `SELECT b.slug AS board, a.board_version, a.fault_id, a.measurements, a.diagnosis, a.correct, a.repaired, a.created_at
         FROM fault_attempts a JOIN boards b ON b.id = a.board_id WHERE a.user_id = ? ORDER BY a.id`, [id]);
    const [tokens] = await db.execute('SELECT kind, created_at, expires_at, used_at FROM email_tokens WHERE user_id = ? ORDER BY id', [id]);
    const json = s => (s == null ? null : JSON.parse(s));
    reply.header('content-disposition', 'attachment; filename="mis-datos-curso-electronica.json"');
    return {
      exportado: new Date().toISOString(),
      cuenta: {
        ...profile(u), edadConfirmada: iso(u.age_confirmed_at), versionPrivacidad: u.privacy_version,
        correoVerificado: iso(u.email_verified_at), actualizada: iso(u.updated_at),
      },
      sesiones: sessions.map(s => ({ dispositivo: s.device, creada: iso(s.created_at), usada: iso(s.last_used_at), caduca: iso(s.expires_at) })),
      enlacesPorCorreo: tokens.map(t => ({ tipo: t.kind, creado: iso(t.created_at), caduca: iso(t.expires_at), usado: iso(t.used_at) })),
      progreso: progress.map(p => ({ leccion: p.lesson_slug, completada: !!p.completed, fecha: iso(p.completed_at), respuestas: json(p.answers), actualizada: iso(p.updated_at) })),
      intentos: attempts.map(a => ({
        placa: a.board, version: a.board_version, averia: a.fault_id, medidas: json(a.measurements),
        diagnostico: a.diagnosis, acertado: !!a.correct, reparado: !!a.repaired, fecha: iso(a.created_at),
      })),
    };
  });

  app.get('/me/sessions', async request => {
    const [rows] = await db.execute('SELECT id, device, created_at, last_used_at FROM sessions WHERE user_id = ? AND expires_at > UTC_TIMESTAMP() ORDER BY last_used_at DESC', [request.user.id]);
    return rows.map(s => ({ id: s.id, dispositivo: s.device, creada: iso(s.created_at), usada: iso(s.last_used_at), actual: s.id === request.user.session_id }));
  });

  app.delete('/me/sessions/:id', { schema: { params: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } } } } }, async (request, reply) => {
    const [r] = await db.execute('DELETE FROM sessions WHERE id = ? AND user_id = ?', [request.params.id, request.user.id]);
    if (!r.affectedRows) throw new ApiError(404, 'no_encontrado', 'No existe esa sesión.');
    if (request.params.id === request.user.session_id) clearCookie(app, reply);
    reply.code(204).send();
  });
}
