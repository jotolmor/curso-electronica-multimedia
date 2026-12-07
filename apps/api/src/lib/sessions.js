// Sesiones: token aleatorio en la cookie «sesion»; en la base, solo su SHA-256. Caducan a los 30 días sin uso, y a
// los 90 de abrirse aunque se usen. Las de un administrador, que puede subir y retirar placas, a las 12 horas sin uso
// y a los 7 días de abrirse.
import { ApiError } from '../errors.js';
import { newToken, sha256 } from './secrets.js';

export const COOKIE = 'sesion';

const iso = d => (d ? d.toISOString() : null);

/* Lo que el sitio ve de la cuenta (perfil y sesión) */
export const profile = u => ({
  email: u.email, nombre: u.display_name, idioma: u.lang, rol: u.role,
  verificado: !!u.email_verified_at, creada: iso(u.created_at),
});
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/* idle: sin uso; max: desde que se abre; touch: cada cuánto se apunta el uso y se alarga la caducidad */
export const LIFETIMES = {
  alumno: { idle: 30 * DAY, max: 90 * DAY, touch: DAY },
  administrador: { idle: 12 * HOUR, max: 7 * DAY, touch: 5 * MINUTE },
};
const lifetime = role => LIFETIMES[role] ?? LIFETIMES.alumno;

/* «Chrome · Windows»: lo justo para reconocer la sesión en el perfil */
export function deviceOf(ua = '') {
  const browser = [['Edg/', 'Edge'], ['OPR/', 'Opera'], ['Firefox/', 'Firefox'], ['Chrome/', 'Chrome'], ['Safari/', 'Safari']]
    .find(([k]) => ua.includes(k))?.[1];
  const os = [['Android', 'Android'], ['iPhone', 'iOS'], ['iPad', 'iPadOS'], ['Windows', 'Windows'], ['Mac OS X', 'macOS'], ['Linux', 'Linux']]
    .find(([k]) => ua.includes(k))?.[1];
  return [browser, os].filter(Boolean).join(' · ') || null;
}

function setCookie(app, reply, token, life) {
  reply.setCookie(COOKIE, token, {
    httpOnly: true, secure: app.config.secureCookie, sameSite: 'lax', path: '/api', maxAge: life.idle / 1000,
  });
}

/* Abre una sesión nueva y pone su cookie */
export async function startSession(app, request, reply, userId) {
  const { token, hash } = newToken();
  const [[{ role }]] = await app.db.execute('SELECT role FROM users WHERE id = ?', [userId]);
  const life = lifetime(role);
  await app.db.execute('INSERT INTO sessions (user_id, token_hash, device, expires_at) VALUES (?, ?, ?, ?)',
    [userId, hash, deviceOf(request.headers['user-agent']), new Date(Date.now() + life.idle)]);
  setCookie(app, reply, token, life);
}

/* Token nuevo para la sesión abierta de user (al cambiar la contraseña): el anterior deja de valer */
export async function renewSession(app, reply, user) {
  const { token, hash } = newToken();
  const life = lifetime(user.role);
  await app.db.execute('UPDATE sessions SET token_hash = ?, last_used_at = UTC_TIMESTAMP(), expires_at = ? WHERE id = ?',
    [hash, new Date(Date.now() + life.idle), user.session_id]);
  setCookie(app, reply, token, life);
}

export function clearCookie(app, reply) {
  reply.clearCookie(COOKIE, { httpOnly: true, secure: app.config.secureCookie, sameSite: 'lax', path: '/api' });
}

/* Usuario de la sesión de la petición, o null. De vez en cuando (touch) alarga la caducidad. */
export async function sessionUser(app, request, reply) {
  const token = request.cookies[COOKIE];
  if (!token || token.length > 100) return null;
  const [[row]] = await app.db.execute(
    `SELECT s.id AS session_id, s.last_used_at, s.created_at AS session_created_at, u.id, u.email, u.display_name, u.lang, u.role, u.email_verified_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND s.created_at > UTC_TIMESTAMP() - INTERVAL 90 DAY`, [sha256(token)]);
  if (!row) return null;
  const life = lifetime(row.role);
  const idle = Date.now() - row.last_used_at.getTime();
  // También para una sesión abierta antes de dar el rol de administrador, que caducaría como la de un alumno
  if (idle > life.idle || Date.now() - row.session_created_at.getTime() > life.max) return null;
  if (idle > life.touch) {
    await app.db.execute('UPDATE sessions SET last_used_at = UTC_TIMESTAMP(), expires_at = ? WHERE id = ?',
      [new Date(Date.now() + life.idle), row.session_id]);
    setCookie(app, reply, token, life);
  }
  delete row.session_created_at;
  return row;
}

/* onRequest: exige sesión y deja el usuario en request.user */
export async function requireUser(request, reply) {
  request.user = await sessionUser(this, request, reply);
  if (!request.user) throw new ApiError(401, 'sin_sesion', 'Hace falta iniciar sesión.');
}

/* onRequest: exige sesión de administrador */
export async function requireAdmin(request, reply) {
  await requireUser.call(this, request, reply);
  if (request.user.role !== 'administrador') throw new ApiError(403, 'prohibido', 'Solo para administradores.');
}
