// Registro, verificación del correo, acceso, salida y cambio de contraseña olvidada.
// Registrarse y pedir el cambio de contraseña responden igual exista o no el correo: el aviso va por correo, sin esperar
// a que salga (si no, el tiempo de respuesta diría si la cuenta existe), y como mucho 3 por dirección y hora.
// Por lo mismo, entrar en una cuenta sin verificar da el error de credenciales aunque la contraseña sea la buena.
import { isIPv6 } from 'node:net';
import { PRIVACY_VERSION } from '../config.js';
import { ApiError } from '../errors.js';
import { siteLink } from '../lib/mail.js';
import { burnTime, hashPassword, newToken, sha256, verifyPassword } from '../lib/secrets.js';
import { clearCookie, COOKIE, profile, sessionUser, startSession } from '../lib/sessions.js';

const HOUR = 3600 * 1000;
const TOKEN_LIFE = { verificar: 7 * 24 * HOUR, contrasena: HOUR };

export const email = { type: 'string', format: 'email', maxLength: 254 };
export const password = { type: 'string', minLength: 10, maxLength: 200 };
export const lang = { enum: ['es', 'en'] };
const token = { type: 'string', pattern: '^[\\w-]{43}$' };
const body = (properties, required = Object.keys(properties)) => ({ body: { type: 'object', additionalProperties: false, properties, required } });
const normal = e => e.trim().toLowerCase();

/* Quién es para contar fallos: la IP, y en IPv6 su red /64, que es lo que suele tener un solo cliente */
export function clientNetwork(ip) {
  const address = ip.split('%')[0];
  if (!isIPv6(address)) return address;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return mapped[1];
  const [head, tail] = address.split('::').map(part => (part ? part.split(':') : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).map(g => parseInt(g, 16).toString(16)).join(':') + '::/64';
}

/* Contador por clave en una ventana de tiempo. En memoria, como el límite por IP (un solo proceso). */
export function failureCounter(limit, windowMs) {
  const seen = new Map();
  return {
    blocked(key) {
      const r = seen.get(key);
      if (r && r.until < Date.now()) seen.delete(key);
      return (seen.get(key)?.count ?? 0) >= limit;
    },
    fail(key) {
      const r = seen.get(key) ?? { count: 0, until: Date.now() + windowMs };
      r.count++;
      seen.set(key, r);
      if (seen.size > 10000) for (const [k, v] of seen) if (v.until < Date.now()) seen.delete(k);
    },
    clear: key => seen.delete(key),
  };
}

export default async function auth(app) {
  const { db, mailer, config } = app;
  const limit = (max, timeWindow) => ({ rateLimit: { max, timeWindow } });
  const MIN15 = 15 * 60 * 1000;
  // Fallos de acceso: 5 por correo e IP (así nadie bloquea la cuenta de otro desde su IP) y 50 por correo
  const failures = failureCounter(config.limits?.loginFailures ?? 5, MIN15);
  const emailFailures = failureCounter(config.limits?.loginFailuresEmail ?? 50, MIN15);
  const mails = failureCounter(config.limits?.mailsPerAddress ?? 3, 4 * MIN15);
  const verifyFailures = failureCounter(5, MIN15);

  /* Reserva uno de los 3 correos por dirección y hora. Se pide antes de tocar los enlaces: sin cupo, los que ya se
     enviaron siguen valiendo. */
  function takeMail(to) {
    if (mails.blocked(to)) return false;
    mails.fail(to);
    return true;
  }

  /* Envía sin esperar: el error se apunta en el registro */
  function mailLater(kind, to, lang, link) {
    mailer.send(kind, to, lang, link).catch(e => app.log.error({ err: e.cause ?? e, kind }, 'correo no enviado'));
  }

  async function issueToken(userId, kind) {
    const t = newToken();
    await db.execute('INSERT INTO email_tokens (user_id, kind, token_hash, expires_at) VALUES (?, ?, ?, ?)',
      [userId, kind, t.hash, new Date(Date.now() + TOKEN_LIFE[kind])]);
    return t.token;
  }

  /* Gasta un token de un solo uso y devuelve su usuario, o falla */
  async function spendToken(raw, kind) {
    const [r] = await db.execute(
      'UPDATE email_tokens SET used_at = UTC_TIMESTAMP() WHERE token_hash = ? AND kind = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()',
      [sha256(raw), kind]);
    if (r.affectedRows !== 1) throw new ApiError(400, 'enlace_no_valido', 'El enlace no es válido o ha caducado.');
    const [[row]] = await db.execute('SELECT user_id FROM email_tokens WHERE token_hash = ?', [sha256(raw)]);
    return row.user_id;
  }

  async function sendVerification(user) {
    mailLater('verificar', user.email, user.lang, siteLink(config, user.lang, 'verificar', await issueToken(user.id, 'verificar')));
  }

  async function sendReset(user) {
    if (!takeMail(user.email)) return;
    await db.execute("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'contrasena'", [user.id]);
    mailLater('contrasena', user.email, user.lang, siteLink(config, user.lang, 'contrasena', await issueToken(user.id, 'contrasena')));
  }

  app.post('/auth/register', {
    config: limit(config.limits?.register ?? 5, '1 hour'),
    schema: body({ email, password, nombre: { type: 'string', maxLength: 80 }, idioma: lang, edad: { const: true } }, ['email', 'password', 'idioma', 'edad']),
  }, async (request, reply) => {
    const b = request.body;
    const address = normal(b.email);
    const hash = await hashPassword(b.password); // también si ya existe: que tarde lo mismo
    let id = null;
    try {
      const [r] = await db.execute(
        'INSERT INTO users (email, password_hash, display_name, lang, age_confirmed_at, privacy_version) VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), ?)',
        [address, hash, b.nombre?.trim() || null, b.idioma, PRIVACY_VERSION]);
      id = r.insertId;
    } catch (e) {
      if (e.code !== 'ER_DUP_ENTRY') throw e;
    }
    if (id) {
      if (takeMail(address)) await sendVerification({ id, email: address, lang: b.idioma });
    } else {
      const [[existing]] = await db.execute('SELECT email, lang FROM users WHERE email = ?', [address]);
      if (takeMail(existing.email)) mailLater('yaExiste', existing.email, existing.lang, `${config.siteUrl}${existing.lang === 'en' ? '/en/' : '/'}#cuenta/olvido`);
    }
    reply.code(202).send({ ok: true });
  });

  /* Confirmar el correo pide también la contraseña elegida al registrarse. Si no, quien registrara el correo de otro
     con una contraseña suya se quedaría con la cuenta en cuanto el dueño abriera el enlace. */
  app.post('/auth/verify', { config: limit(config.limits?.verify ?? 20, '15 minutes'), schema: body({ token, password: { type: 'string', maxLength: 200 } }) }, async (request, reply) => {
    const hash = sha256(request.body.token);
    const [[pending]] = await db.execute(
      `SELECT t.user_id, u.password_hash FROM email_tokens t JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = ? AND t.kind = 'verificar' AND t.used_at IS NULL AND t.expires_at > UTC_TIMESTAMP()`, [hash]);
    if (!pending) throw new ApiError(400, 'enlace_no_valido', 'El enlace no es válido o ha caducado.');
    if (verifyFailures.blocked(hash)) throw new ApiError(429, 'demasiados_intentos', 'Demasiados intentos. Prueba dentro de 15 minutos.');
    verifyFailures.fail(hash); // antes de comprobar, como en el acceso
    if (!(await verifyPassword(request.body.password, pending.password_hash))) {
      throw new ApiError(403, 'contrasena_incorrecta', 'La contraseña no es la que elegiste al registrarte.');
    }
    verifyFailures.clear(hash);
    const userId = await spendToken(request.body.token, 'verificar');
    await db.execute('UPDATE users SET email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()) WHERE id = ?', [userId]);
    await startSession(app, request, reply, userId);
    reply.code(204).send();
  });

  app.post('/auth/verify/resend', { config: limit(5, '1 hour'), schema: body({ email }) }, async (request, reply) => {
    const [[user]] = await db.execute('SELECT id, email, lang FROM users WHERE email = ? AND email_verified_at IS NULL', [normal(request.body.email)]);
    if (user && takeMail(user.email)) {
      await db.execute("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'verificar'", [user.id]);
      await sendVerification(user);
    }
    reply.code(202).send({ ok: true });
  });

  app.post('/auth/login', {
    config: limit(config.limits?.login ?? 10, '1 minute'),
    schema: body({ email, password: { type: 'string', maxLength: 200 } }),
  }, async (request, reply) => {
    const address = normal(request.body.email);
    const key = `${address} ${clientNetwork(request.ip)}`;
    if (failures.blocked(key) || emailFailures.blocked(address)) {
      throw new ApiError(429, 'demasiados_intentos', 'Demasiados intentos con este correo. Prueba dentro de 15 minutos.');
    }
    // Se cuenta antes de comprobar, para que varias peticiones a la vez no pasen del límite
    failures.fail(key);
    emailFailures.fail(address);
    const [[user]] = await db.execute('SELECT id, email, lang, password_hash, email_verified_at FROM users WHERE email = ?', [address]);
    const ok = user ? await verifyPassword(request.body.password, user.password_hash) : (await burnTime(request.body.password), false);
    if (!ok || !user.email_verified_at) {
      // Sin verificar y con la contraseña buena: otro enlace, sin esperar (el tiempo de respuesta no debe delatarlo).
      // Los anteriores siguen valiendo: puede que se esté a punto de abrir el primero.
      if (ok && takeMail(user.email)) sendVerification(user).catch(e => app.log.error({ err: e }, 'enlace de verificación no creado'));
      throw new ApiError(401, 'credenciales_incorrectas', 'El correo o la contraseña no son correctos.');
    }
    failures.clear(key);
    emailFailures.clear(address);
    await startSession(app, request, reply, user.id);
    reply.code(204).send();
  });

  /* Para el sitio al cargar: si la API responde y quién tiene la sesión abierta (null sin sesión, sin error 401) */
  app.get('/auth/session', async (request, reply) => {
    const s = await sessionUser(app, request, reply);
    if (!s) return { usuario: null };
    const [[u]] = await db.execute('SELECT * FROM users WHERE id = ?', [s.id]);
    return { usuario: profile(u) };
  });

  app.post('/auth/logout', async (request, reply) => {
    const t = request.cookies[COOKIE];
    if (t) await db.execute('DELETE FROM sessions WHERE token_hash = ?', [sha256(t)]);
    clearCookie(app, reply);
    reply.code(204).send();
  });

  app.post('/auth/password/forgot', { config: limit(5, '1 hour'), schema: body({ email }) }, async (request, reply) => {
    const [[user]] = await db.execute('SELECT id, email, lang FROM users WHERE email = ?', [normal(request.body.email)]);
    if (user) await sendReset(user);
    reply.code(202).send({ ok: true });
  });

  /* Contraseña nueva con el enlace del correo. Abrir el enlace también confirma el correo. Cierra todas las sesiones
     y no abre ninguna (como aconseja OWASP): se entra después con la contraseña nueva. Devuelve el correo para
     ponerlo en el formulario de acceso; quien tiene el enlace ya lo conoce. */
  app.post('/auth/password/reset', { config: limit(20, '15 minutes'), schema: body({ token, password }) }, async (request, reply) => {
    const hash = await hashPassword(request.body.password); // antes de gastar el enlace: si falla, el enlace sigue valiendo
    const userId = await spendToken(request.body.token, 'contrasena');
    await db.execute('UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()) WHERE id = ?', [hash, userId]);
    await db.execute('DELETE FROM sessions WHERE user_id = ?', [userId]);
    const [[u]] = await db.execute('SELECT email FROM users WHERE id = ?', [userId]);
    emailFailures.clear(u.email);
    return { email: u.email };
  });
}
