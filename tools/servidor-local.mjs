// El curso completo en este equipo, como en producción: construye el sitio, prepara la base local y sirve sitio y API
// en la misma dirección, con las cabeceras de _headers.
//   npm run local [-- --puerto 8080] [-- --red]
// --red: escucha también en la red local (para probar desde un móvil en la misma wifi).
// El sitio queda en node_modules/.cache/curso-local (git lo ignora) y no lleva las placas privadas: las de
// private-boards se suben y publican en la base local, y la práctica 18 las pide a la API.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { build } from 'vite';
import { connect, createSchema, dbConfig, dbError, syncLessons, uploadBoard } from '@curso/db';
import { buildApp } from '../apps/api/src/app.js';
import { apiConfig } from '../apps/api/src/config.js';
import { createMailer } from '../apps/api/src/lib/mail.js';
import { staticSite } from './lib/sitio-estatico.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SITE = path.join(ROOT, 'node_modules/.cache/curso-local/sitio');
const PRIVATE = path.join(ROOT, 'private-boards');
const XAMPP = 'C:/xampp/mysql/bin';

// PowerShell puede comerse el «--» de «npm run local -- --red»: entonces npm deja la opción en npm_config_*
const args = process.argv.slice(2);
const lan = args.includes('--red') || !!process.env.npm_config_red;
const portArg = args.includes('--puerto') ? args[args.indexOf('--puerto') + 1]
  : /^\d+$/.test(process.env.npm_config_puerto ?? '') ? process.env.npm_config_puerto : args.find(a => /^\d+$/.test(a));
const port = Number(portArg ?? 8080);

const fail = message => { console.error(message); process.exit(1); };
if (!Number.isInteger(port) || port < 1 || port > 65535) fail('Puerto no válido.');

const db = dbConfig();
process.env.NODE_ENV = 'development'; // aunque .env diga otra cosa: esto es solo para probar
if (!['127.0.0.1', 'localhost', '::1'].includes(db.host)) fail(`DB_HOST es «${db.host}»: este servidor solo usa una base de este equipo.`);

const ping = async () => {
  const { database, ...server } = db;
  const conn = await mysql.createConnection(server);
  await conn.end();
};

/* Si la base no responde y está la MariaDB de XAMPP, la arranca (se queda en marcha al salir) */
async function ensureDatabase() {
  try { return await ping(); } catch (e) {
    if (!['ECONNREFUSED', 'ETIMEDOUT'].includes(e.code)) fail('Base de datos: ' + dbError(e) + '\nRevisa DB_USER y DB_PASSWORD en .env.');
  }
  const help = `Arranca MySQL desde el panel de XAMPP, o con:\n  ${XAMPP}/mysqld.exe --defaults-file=${XAMPP}/my.ini --standalone`;
  if (!fs.existsSync(XAMPP + '/mysqld.exe')) fail('No hay base de datos en marcha. ' + help);
  console.log('Arrancando MariaDB de XAMPP…');
  spawn(XAMPP + '/mysqld.exe', [`--defaults-file=${XAMPP}/my.ini`, '--standalone'], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    try { return await ping(); } catch { /* todavía no */ }
  }
  fail('MariaDB no responde. ' + help);
}

/* Sube las placas de private-boards y publica las nuevas o cambiadas. Una retirada desde el panel se queda retirada. */
async function uploadPrivateBoards(conn) {
  if (!fs.existsSync(PRIVATE)) return;
  for (const dir of fs.readdirSync(PRIVATE)) {
    const file = path.join(PRIVATE, dir, 'placa.json');
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const { slug, version, unchanged } = await uploadBoard(conn, text, { note: 'servidor local', by: 'servidor local' });
    const [[board]] = await conn.execute('SELECT status FROM boards WHERE slug = ?', [slug]);
    if (board.status === 'retirada') console.log(`Placa ${slug}: está retirada; se queda así.`);
    else if (!unchanged || board.status === 'borrador') {
      const { name } = JSON.parse(text).ficha;
      await conn.execute("UPDATE boards SET published_version = ?, status = 'publicada', name_es = ?, name_en = ? WHERE slug = ?",
        [version, name.es, name.en ?? null, slug]);
      console.log(`Placa ${slug}: publicada la versión ${version} en la base local.`);
    } else console.log(`Placa ${slug}: sin cambios.`);
  }
}

/* Direcciones IPv4 de este equipo en la red local; las de adaptadores virtuales (VirtualBox, WSL…), al final */
const virtual = ([name, a]) => /virtual|vbox|vmware|vethernet|wsl|docker/i.test(name) || a.address.startsWith('192.168.56.');
const addresses = () => Object.entries(os.networkInterfaces()).flatMap(([name, list]) => list.map(a => [name, a]))
  .filter(([, a]) => a.family === 'IPv4' && !a.internal && /^(192.168.|10.|172.(1[6-9]|2d|3[01]).)/.test(a.address))
  .sort((a, b) => virtual(a) - virtual(b)).map(([, a]) => a.address);

await ensureDatabase();
try {
  await createSchema(db);
  const conn = await connect(db);
  try {
    await syncLessons(conn);
    await uploadPrivateBoards(conn);
  } finally {
    await conn.end();
  }
} catch (e) {
  fail('Base de datos: ' + dbError(e));
}

console.log('Construyendo el sitio…');
process.env.VITE_API_URL = '/api/v1';
await build({ root: path.join(ROOT, 'apps/web'), configFile: path.join(ROOT, 'apps/web/vite.config.js'), logLevel: 'warn', build: { outDir: SITE, emptyOutDir: true } });

const ips = lan ? addresses() : [];
const origins = ['localhost', '127.0.0.1', ...ips].map(h => `http://${h}:${port}`);
const config = apiConfig({
  origins, siteUrl: `http://${ips[0] ?? 'localhost'}:${port}`, secureCookie: false, trustProxy: false, logger: false,
  mail: { transport: 'archivo' }, db,
});
const mailer = createMailer(config);
const send = mailer.send.bind(mailer);
mailer.send = async (kind, to, lang, link) => {
  await send(kind, to, lang, link);
  console.log(`\nCorreo «${kind}» para ${to} (copia en apps/api/buzon):\n  ${link}`);
};
const app = await buildApp(config, { mailer });
await app.ready();

const site = staticSite(SITE);
const server = http.createServer((req, res) => (/^\/api(\/|\?|$)/.test(req.url) ? app.routing(req, res) : site(req, res)));
server.on('error', e => fail(e.code === 'EADDRINUSE' ? `El puerto ${port} está ocupado: prueba «npm run local -- --puerto ${port + 1}».` : e.message));
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`
Curso:   http://localhost:${port}
Panel:   http://localhost:${port}/admin/
Correos: no se envían; quedan en ${path.join(ROOT, 'apps/api/buzon')} y el enlace sale aquí.
Administrador: crea una cuenta en el curso, confirma el correo con su enlace y, en otra terminal:
  node tools/admin.mjs tu-correo@ejemplo.com`);
  if (lan) {
    console.log(`
Desde el móvil, en la misma wifi: ${ips.map(ip => `http://${ip}:${port}`).join('  o  ') || '(no se ha encontrado ninguna dirección de red local)'}
AVISO: cualquiera en esta red puede entrar en el servidor, y sin https las contraseñas viajan sin cifrar (usa una de
prueba). Sin https tampoco hay app instalable ni service worker. Si Windows pregunta, permite Node solo en redes privadas.`);
  }
  console.log('\nCtrl+C para apagar.');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close();
    server.closeAllConnections();
    app.close().then(() => process.exit(0));
  });
}
