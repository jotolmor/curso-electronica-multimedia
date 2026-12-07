// Ayuda para las pruebas de la API: una base propia por archivo de pruebas (curso_pruebas_api_<nombre>), creada y
// borrada en cada ejecución, correo en memoria y clientes con su propia cookie. Sin servidor de base de datos se
// omiten; con DB_EXIGIR=1 (GitHub Actions) fallan.
import mysql from 'mysql2/promise';
import { createPool, createSchema, dbConfig, syncLessons } from '@curso/db';
import { buildApp, PREFIX } from '../src/app.js';
import { apiConfig } from '../src/config.js';

export const ORIGIN = 'http://sitio.prueba';

export async function setup(name, overrides = {}) {
  const config = dbConfig({ database: `curso_pruebas_api_${name}` });
  let server;
  // Con muchas pruebas a la vez, MariaDB de XAMPP corta a veces la conexión al abrirla: se reintenta
  for (let attempt = 1; !server; attempt++) {
    try {
      const { database, ...rest } = config;
      server = await mysql.createConnection(rest);
    } catch (e) {
      if (['ECONNRESET', 'PROTOCOL_CONNECTION_LOST'].includes(e.code) && attempt < 5) {
        await new Promise(r => setTimeout(r, 500 * attempt));
        continue;
      }
      if (process.env.DB_EXIGIR) throw new Error('No hay servidor de base de datos: ' + e.code);
      return { skip: 'sin servidor de base de datos (arranca MySQL en XAMPP)' };
    }
  }
  await server.query(`DROP DATABASE IF EXISTS ${config.database}`);
  await createSchema(config);
  const db = createPool(config);
  await syncLessons(db);
  const app = await buildApp(apiConfig({
    logger: false, origins: [ORIGIN], siteUrl: 'http://sitio.prueba', secureCookie: true,
    mail: { transport: 'memoria' }, db: config, ...overrides,
  }), { db });
  return {
    app, db, outbox: app.mailer.outbox,
    async close() {
      await app.close();
      await server.query(`DROP DATABASE IF EXISTS ${config.database}`);
      await server.end();
    },
  };
}

/* Un navegador: guarda la cookie de sesión y manda Origin del sitio */
export function client(app, { origin = ORIGIN, ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36' } = {}) {
  const c = {
    cookie: null,
    lastSetCookie: null,
    async call(method, url, body, headers = {}) {
      const res = await app.inject({
        method, url: PREFIX + url, payload: body,
        headers: { ...(origin && { origin }), 'user-agent': ua, ...(c.cookie && { cookie: c.cookie }), ...headers },
      });
      const set = res.headers['set-cookie'];
      if (set) {
        c.lastSetCookie = [].concat(set).join('\n');
        const m = /^sesion=([^;]*)/.exec(c.lastSetCookie);
        c.cookie = m && m[1] ? `sesion=${m[1]}` : null;
      }
      let json = null;
      try { json = res.json(); } catch { /* sin cuerpo */ }
      return { status: res.statusCode, json, headers: res.headers };
    },
  };
  for (const m of ['get', 'post', 'put', 'patch', 'delete']) c[m] = (url, body, headers) => c.call(m.toUpperCase(), url, body, headers);
  return c;
}

/* Token del último correo de un tipo enviado a una dirección */
export function tokenFrom(outbox, to, kind) {
  const mail = outbox.findLast(m => m.to === to && m.kind === kind);
  if (!mail) throw new Error(`No hay correo «${kind}» para ${to}`);
  return mail.link.split('/').pop();
}

/* Crea una cuenta verificada con sesión abierta */
export async function account(ctx, email, password = 'contraseña segura') {
  const c = client(ctx.app);
  const r = await c.post('/auth/register', { email, password, idioma: 'es', edad: true });
  if (r.status !== 202) throw new Error('registro: ' + JSON.stringify(r.json));
  const v = await c.post('/auth/verify', { token: tokenFrom(ctx.outbox, email, 'verificar'), password });
  if (v.status !== 204) throw new Error('verificar: ' + JSON.stringify(v.json));
  return c;
}
