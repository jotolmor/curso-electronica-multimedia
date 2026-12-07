// Cuentas, sesiones, perfil, derechos sobre los datos y protecciones de la API
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { account, client, setup, tokenFrom } from './ayuda.mjs';

const ctx = await setup('cuentas', { limits: { loginFailures: 5, register: 1000, login: 1000 } });
const skip = ctx.skip ?? false;
after(() => ctx.close?.());

test('salud, rutas desconocidas y formato de los errores', { skip }, async () => {
  const c = client(ctx.app);
  assert.deepEqual((await c.get('/salud')).json, { ok: true });
  const r = await c.get('/nada');
  assert.equal(r.status, 404);
  assert.deepEqual(Object.keys(r.json.error), ['codigo', 'mensaje']);
  assert.equal(r.headers['cache-control'], 'no-store');
});

test('lo que cambia algo solo llega desde el sitio y en JSON', { skip }, async () => {
  const sinOrigen = client(ctx.app, { origin: null });
  assert.equal((await sinOrigen.post('/auth/login', { email: 'a@b.es', password: 'x' })).json.error.codigo, 'origen_no_permitido');
  const otro = client(ctx.app, { origin: 'https://otra-web.example' });
  assert.equal((await otro.post('/auth/login', { email: 'a@b.es', password: 'x' })).status, 403);
  const c = client(ctx.app);
  const r = await c.post('/auth/login', 'email=a@b.es', { 'content-type': 'text/plain' });
  assert.equal(r.status, 415);
  assert.equal(r.json.error.codigo, 'tipo_no_admitido');
  // CORS: el sitio puede leer las respuestas con credenciales; otra web no
  const pre = await ctx.app.inject({ method: 'OPTIONS', url: '/api/v1/me', headers: { origin: 'http://sitio.prueba', 'access-control-request-method': 'PATCH' } });
  assert.equal(pre.headers['access-control-allow-origin'], 'http://sitio.prueba');
  assert.equal(pre.headers['access-control-allow-credentials'], 'true');
  const ajena = await ctx.app.inject({ method: 'OPTIONS', url: '/api/v1/me', headers: { origin: 'https://otra-web.example', 'access-control-request-method': 'PATCH' } });
  assert.equal(ajena.headers['access-control-allow-origin'], undefined);
});

test('registro: entradas validadas', { skip }, async () => {
  const c = client(ctx.app);
  const bad = async (body, field) => {
    const r = await c.post('/auth/register', { email: 'v@prueba.es', password: 'contraseña segura', idioma: 'es', edad: true, ...body });
    assert.equal(r.status, 400, field);
    assert.equal(r.json.error.codigo, 'entrada_no_valida', field);
  };
  await bad({ password: 'corta' }, 'contraseña corta');
  await bad({ edad: false }, 'sin la casilla de edad');
  await bad({ email: 'no es un correo' }, 'correo');
  await bad({ idioma: 'fr' }, 'idioma');
  await bad({ rol: 'administrador' }, 'campo de más');
  const [[{ n }]] = await ctx.db.query("SELECT COUNT(*) AS n FROM users WHERE email = 'v@prueba.es'");
  assert.equal(n, 0);
});

test('registro, verificación del correo y acceso', { skip }, async () => {
  const c = client(ctx.app);
  const r = await c.post('/auth/register', { email: 'Ana@Prueba.ES', password: 'contraseña segura', nombre: 'Ana', idioma: 'en', edad: true });
  assert.equal(r.status, 202);
  assert.equal(c.cookie, null, 'registrarse no abre sesión');
  const mail = ctx.outbox.at(-1);
  assert.equal(mail.to, 'ana@prueba.es');
  assert.equal(mail.subject, 'Confirm your email');
  assert.match(mail.link, /^http:\/\/sitio\.prueba\/en\/#cuenta\/verificar\/[\w-]{43}$/);
  const [[u]] = await ctx.db.query("SELECT display_name, lang, role, email_verified_at, age_confirmed_at, privacy_version FROM users WHERE email = 'ana@prueba.es'");
  assert.equal(u.role, 'alumno');
  assert.equal(u.email_verified_at, null);
  assert.ok(u.age_confirmed_at instanceof Date && u.privacy_version);

  // Sin verificar no se entra, y el error no se distingue del de una contraseña mala
  const antes = await c.post('/auth/login', { email: 'ana@prueba.es', password: 'contraseña segura' });
  assert.equal(antes.status, 401);
  assert.equal(antes.json.error.codigo, 'credenciales_incorrectas');
  // El enlace, con la contraseña elegida al registrarse, verifica y abre sesión; solo sirve una vez
  const token = tokenFrom(ctx.outbox, 'ana@prueba.es', 'verificar');
  assert.equal((await c.post('/auth/verify', { token, password: 'otra contraseña' })).json.error.codigo, 'contrasena_incorrecta');
  assert.equal((await c.post('/auth/verify', { token, password: 'contraseña segura' })).status, 204);
  assert.match(c.lastSetCookie, /^sesion=[\w-]+; Max-Age=2592000; Path=\/api; HttpOnly; Secure; SameSite=Lax/);
  assert.deepEqual((await c.get('/me')).json, { email: 'ana@prueba.es', nombre: 'Ana', idioma: 'en', rol: 'alumno', verificado: true, creada: (await c.get('/me')).json.creada });
  assert.equal((await client(ctx.app).post('/auth/verify', { token, password: 'contraseña segura' })).json.error.codigo, 'enlace_no_valido');
  // En la base no está el token, solo su hash
  const [[s]] = await ctx.db.query('SELECT token_hash, device FROM sessions LIMIT 1');
  assert.ok(!c.cookie.includes(s.token_hash));
  assert.equal(s.device, 'Chrome · Windows');

  // El sitio pregunta al cargar quién tiene la sesión: sin sesión, null y no un 401
  assert.equal((await c.get('/auth/session')).json.usuario.email, 'ana@prueba.es');
  assert.deepEqual((await client(ctx.app).get('/auth/session')).json, { usuario: null });

  // Salir y volver a entrar
  assert.equal((await c.post('/auth/logout')).status, 204);
  assert.equal((await c.get('/me')).status, 401);
  assert.deepEqual((await c.get('/auth/session')).json, { usuario: null });
  assert.equal((await c.post('/auth/login', { email: 'ANA@prueba.es', password: 'contraseña segura' })).status, 204);
  assert.equal((await c.get('/me')).status, 200);
});

test('registrarse con un correo que ya existe responde igual y avisa por correo', { skip }, async () => {
  await account(ctx, 'repe@prueba.es');
  const r = await client(ctx.app).post('/auth/register', { email: 'repe@prueba.es', password: 'otra contraseña', idioma: 'es', edad: true });
  assert.equal(r.status, 202);
  assert.deepEqual(r.json, { ok: true });
  assert.equal(ctx.outbox.at(-1).kind, 'yaExiste');
  assert.match(JSON.stringify(ctx.outbox.at(-1)), /#cuenta\/olvido(?![a-z])/);
  const [[{ n }]] = await ctx.db.query("SELECT COUNT(*) AS n FROM users WHERE email = 'repe@prueba.es'");
  assert.equal(n, 1);
  // Volver a pedir la verificación de una cuenta ya verificada no envía nada
  const sent = ctx.outbox.length;
  assert.equal((await client(ctx.app).post('/auth/verify/resend', { email: 'repe@prueba.es' })).status, 202);
  assert.equal(ctx.outbox.length, sent);
});

test('quien registra el correo de otro no se queda con la cuenta', { skip }, async () => {
  // El atacante registra el correo de la víctima con una contraseña suya; la víctima abre el enlace
  await client(ctx.app).post('/auth/register', { email: 'victima@prueba.es', password: 'la del atacante', idioma: 'es', edad: true });
  const victima = client(ctx.app);
  const token = tokenFrom(ctx.outbox, 'victima@prueba.es', 'verificar');
  assert.equal((await victima.post('/auth/verify', { token, password: 'la de la víctima' })).status, 403, 'sin la contraseña no se verifica');
  // La víctima pide cambiar la contraseña: eso verifica el correo y deja fuera la del atacante
  await victima.post('/auth/password/forgot', { email: 'victima@prueba.es' });
  await victima.post('/auth/password/reset', { token: tokenFrom(ctx.outbox, 'victima@prueba.es', 'contrasena'), password: 'la de la víctima' });
  assert.equal((await client(ctx.app).post('/auth/login', { email: 'victima@prueba.es', password: 'la del atacante' })).status, 401);
});

test('como mucho 3 correos por dirección y hora', { skip }, async () => {
  const c = client(ctx.app);
  await c.post('/auth/register', { email: 'buzon@prueba.es', password: 'contraseña segura', idioma: 'es', edad: true });
  for (let i = 0; i < 4; i++) assert.equal((await c.post('/auth/verify/resend', { email: 'buzon@prueba.es' })).status, 202);
  assert.equal(ctx.outbox.filter(m => m.to === 'buzon@prueba.es').length, 3);
});

test('acceso: errores iguales para correo y contraseña, y límite de fallos por correo', { skip }, async () => {
  await account(ctx, 'luis@prueba.es');
  const c = client(ctx.app);
  const noExiste = await c.post('/auth/login', { email: 'nadie@prueba.es', password: 'contraseña segura' });
  const mala = await c.post('/auth/login', { email: 'luis@prueba.es', password: 'equivocada!' });
  assert.deepEqual(noExiste.json, mala.json);
  assert.equal(mala.status, 401);
  for (let i = 0; i < 4; i++) await c.post('/auth/login', { email: 'luis@prueba.es', password: 'equivocada!' });
  const bloqueada = await c.post('/auth/login', { email: 'luis@prueba.es', password: 'contraseña segura' });
  assert.equal(bloqueada.status, 429);
  assert.equal(bloqueada.json.error.codigo, 'demasiados_intentos');
  // Desde otra IP, el dueño sí entra: nadie bloquea la cuenta de otro
  const res = await ctx.app.inject({ method: 'POST', url: '/api/v1/auth/login', remoteAddress: '10.0.0.9',
    headers: { origin: 'http://sitio.prueba' }, payload: { email: 'luis@prueba.es', password: 'contraseña segura' } });
  assert.equal(res.statusCode, 204);
});

test('contraseña olvidada: enlace de un solo uso que cierra las sesiones y no abre ninguna', { skip }, async () => {
  const a = await account(ctx, 'eva@prueba.es');
  const sent = ctx.outbox.length;
  assert.equal((await client(ctx.app).post('/auth/password/forgot', { email: 'nadie@prueba.es' })).status, 202);
  assert.equal(ctx.outbox.length, sent, 'a un correo que no existe no se envía nada');
  const b = client(ctx.app);
  assert.equal((await b.post('/auth/password/forgot', { email: 'eva@prueba.es' })).status, 202);
  const token = tokenFrom(ctx.outbox, 'eva@prueba.es', 'contrasena');
  assert.match(ctx.outbox.at(-1).link, /\/#cuenta\/contrasena\//);
  assert.equal((await b.post('/auth/password/reset', { token, password: 'corta' })).status, 400);
  const reset = await b.post('/auth/password/reset', { token, password: 'nueva contraseña' });
  assert.equal(reset.status, 200);
  assert.deepEqual(reset.json, { email: 'eva@prueba.es' }, 'el correo, para el formulario de acceso');
  assert.equal(b.cookie, null, 'no abre sesión: se entra con la contraseña nueva');
  assert.equal((await b.get('/me')).status, 401);
  assert.equal((await a.get('/me')).status, 401, 'la sesión de antes se ha cerrado');
  assert.equal((await b.post('/auth/password/reset', { token, password: 'otra más larga' })).json.error.codigo, 'enlace_no_valido');
  assert.equal((await client(ctx.app).post('/auth/login', { email: 'eva@prueba.es', password: 'contraseña segura' })).status, 401);
  assert.equal((await client(ctx.app).post('/auth/login', { email: 'eva@prueba.es', password: 'nueva contraseña' })).status, 204);
  // Un enlace caducado no sirve
  await b.post('/auth/password/forgot', { email: 'eva@prueba.es' });
  await ctx.db.query("UPDATE email_tokens SET expires_at = UTC_TIMESTAMP() - INTERVAL 1 MINUTE WHERE kind = 'contrasena' AND used_at IS NULL");
  assert.equal((await b.post('/auth/password/reset', { token: tokenFrom(ctx.outbox, 'eva@prueba.es', 'contrasena'), password: 'nueva contraseña 2' })).status, 400);
});

test('sesiones de administrador: 12 horas sin uso y 7 días como máximo', { skip }, async () => {
  const alumno = await account(ctx, 'alumna@prueba.es');
  await alumno.post('/auth/logout');
  await ctx.db.query("UPDATE users SET role = 'administrador' WHERE email = 'alumna@prueba.es'");
  const admin = client(ctx.app);
  assert.equal((await admin.post('/auth/login', { email: 'alumna@prueba.es', password: 'contraseña segura' })).status, 204);
  assert.match(admin.lastSetCookie, /^sesion=[\w-]+; Max-Age=43200;/);
  const [[{ min }]] = await ctx.db.query("SELECT TIMESTAMPDIFF(MINUTE, UTC_TIMESTAMP(), s.expires_at) AS min FROM sessions s JOIN users u ON u.id = s.user_id WHERE u.email = 'alumna@prueba.es'");
  assert.ok(min > 700 && min <= 720, `caduca en 12 horas (${min} min)`);
  const set = (cambio, where = '') => ctx.db.query(
    `UPDATE sessions s JOIN users u ON u.id = s.user_id SET ${cambio} WHERE u.email = 'alumna@prueba.es' ${where}`);
  // Usada hace 11 horas: sigue, y se alarga
  await set('s.last_used_at = UTC_TIMESTAMP() - INTERVAL 11 HOUR');
  assert.equal((await admin.get('/me')).status, 200);
  assert.match(admin.lastSetCookie, /Max-Age=43200/);
  // Más de 12 horas sin uso: cerrada, aunque expires_at no lo diga (sesión abierta antes de dar el rol)
  await set('s.last_used_at = UTC_TIMESTAMP() - INTERVAL 13 HOUR, s.expires_at = UTC_TIMESTAMP() + INTERVAL 1 DAY');
  assert.equal((await admin.get('/me')).status, 401);
  // Abierta hace más de 7 días: cerrada, aunque se haya usado ahora
  const otra = client(ctx.app);
  await otra.post('/auth/login', { email: 'alumna@prueba.es', password: 'contraseña segura' });
  await set('s.created_at = UTC_TIMESTAMP() - INTERVAL 8 DAY', 'AND s.last_used_at > UTC_TIMESTAMP() - INTERVAL 1 MINUTE');
  assert.equal((await otra.get('/me')).status, 401);
  // A un alumno, 8 días desde que se abrió no le cierra la sesión
  const alumno2 = await account(ctx, 'alumno2@prueba.es');
  await ctx.db.query("UPDATE sessions s JOIN users u ON u.id = s.user_id SET s.created_at = UTC_TIMESTAMP() - INTERVAL 8 DAY WHERE u.email = 'alumno2@prueba.es'");
  assert.equal((await alumno2.get('/me')).status, 200);
});

test('perfil: cambiar nombre, idioma y contraseña', { skip }, async () => {
  const a = await account(ctx, 'pepe@prueba.es');
  const otra = client(ctx.app);
  await otra.post('/auth/login', { email: 'pepe@prueba.es', password: 'contraseña segura' });
  assert.equal((await a.patch('/me', { nombre: '  Pepe  ', idioma: 'en' })).json.nombre, 'Pepe');
  assert.equal((await a.patch('/me', { rol: 'administrador' })).status, 400, 'el rol no se cambia desde el perfil');
  assert.equal((await a.patch('/me', { contrasenaNueva: 'nueva contraseña' })).status, 400, 'hace falta la actual');
  assert.equal((await a.patch('/me', { contrasenaActual: 'mal', contrasenaNueva: 'nueva contraseña' })).json.error.codigo, 'contrasena_incorrecta');
  assert.equal((await a.patch('/me', { contrasenaActual: 'contraseña segura', contrasenaNueva: 'nueva contraseña' })).status, 200);
  assert.equal((await a.get('/me')).status, 200, 'esta sesión sigue');
  assert.equal((await otra.get('/me')).status, 401, 'las demás se cierran');
  assert.equal((await a.patch('/me', { nombre: null })).json.nombre, null);
});

test('sesiones: se listan y se cierran, solo las propias', { skip }, async () => {
  const a = await account(ctx, 'sesiones@prueba.es');
  const movil = client(ctx.app, { ua: 'Mozilla/5.0 (Linux; Android 14) Firefox/130.0' });
  await movil.post('/auth/login', { email: 'sesiones@prueba.es', password: 'contraseña segura' });
  const list = (await a.get('/me/sessions')).json;
  assert.deepEqual(list.map(s => [s.dispositivo, s.actual]).sort(), [['Chrome · Windows', true], ['Firefox · Android', false]]);
  const ajeno = await account(ctx, 'ajeno@prueba.es');
  const suya = list.find(s => !s.actual).id;
  assert.equal((await ajeno.delete(`/me/sessions/${suya}`)).status, 404, 'no se cierran sesiones de otro');
  assert.equal((await movil.get('/me')).status, 200);
  assert.equal((await a.delete(`/me/sessions/${suya}`)).status, 204);
  assert.equal((await movil.get('/me')).status, 401);
});

test('progreso: guardar, importar (gana la unión) y solo el propio', { skip }, async () => {
  const a = await account(ctx, 'prog@prueba.es');
  const b = await account(ctx, 'otro@prueba.es');
  assert.deepEqual((await a.get('/progress')).json, { lecciones: {} });
  assert.equal((await a.put('/progress/lessons/seguridad', { completada: true })).status, 204);
  assert.equal((await a.put('/progress/lessons/no-existe', { completada: true })).json.error.codigo, 'leccion_desconocida');
  assert.equal((await a.put('/progress/lessons/seguridad', { completada: 'sí' })).status, 400);
  const fecha = (await a.get('/progress')).json.lecciones.seguridad.fecha;
  assert.ok(fecha);
  const imp = await a.post('/progress/import', { lecciones: { inicio: true, seguridad: true, fundamentos: false, antigua: true } });
  assert.deepEqual(Object.keys(imp.json.lecciones).sort(), ['inicio', 'seguridad']);
  assert.equal(imp.json.lecciones.seguridad.fecha, fecha, 'importar no cambia la fecha de lo ya completado');
  assert.equal((await a.put('/progress/lessons/inicio', { completada: false })).status, 204);
  assert.deepEqual(Object.keys((await a.get('/progress')).json.lecciones), ['seguridad']);
  assert.deepEqual((await b.get('/progress')).json, { lecciones: {} });
  assert.equal((await client(ctx.app).get('/progress')).status, 401);
  const muchas = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`l${i}`, true]));
  assert.equal((await a.post('/progress/import', { lecciones: muchas })).status, 400);
});

test('descargar los datos y borrar la cuenta', { skip }, async () => {
  const a = await account(ctx, 'borrar@prueba.es');
  await a.put('/progress/lessons/seguridad', { completada: true });
  const r = await a.get('/me/export');
  assert.match(r.headers['content-disposition'], /attachment/);
  assert.equal(r.json.cuenta.email, 'borrar@prueba.es');
  assert.equal(r.json.progreso[0].leccion, 'seguridad');
  assert.equal(r.json.sesiones.length, 1);
  assert.ok(!/argon2|token_hash|password/.test(JSON.stringify(r.json)), 'sin hashes');

  assert.equal((await a.delete('/me', { contrasena: 'mal' })).status, 403);
  assert.equal((await a.delete('/me', { contrasena: 'contraseña segura' })).status, 204);
  assert.equal((await a.get('/me')).status, 401);
  for (const table of ['users', 'sessions', 'email_tokens', 'lesson_progress']) {
    const [[{ n }]] = await ctx.db.query(`SELECT COUNT(*) AS n FROM ${table} t ${table === 'users' ? 'WHERE t.email' : 'JOIN users u ON u.id = t.user_id WHERE u.email'} = 'borrar@prueba.es'`);
    assert.equal(n, 0, table);
  }
  const [[{ huerfanos }]] = await ctx.db.query('SELECT COUNT(*) AS huerfanos FROM lesson_progress WHERE user_id NOT IN (SELECT id FROM users)');
  assert.equal(huerfanos, 0);
});
