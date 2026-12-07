// La cuenta en el sitio, contra la API y su base de pruebas: registro, confirmación, progreso guardado en el servidor y
// visto desde otro equipo, perfil, descarga, contraseña olvidada y borrado. Construye su propia copia del sitio con
// VITE_API_URL (la de «npm run build» no tiene API). Cada «equipo» es un contexto del navegador con su cookie de
// sesión; la API se llama sin abrir puertos (inject). Sin servidor de base de datos se omite, salvo con DB_EXIGIR=1.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, openCourse, openLesson } from '../../../tools/lib/browser.mjs';
import { spanishIn } from '../../../tools/lib/traducciones.mjs';
import { client, setup, tokenFrom } from '../../api/test/ayuda.mjs';
import { buildWithApi, device, realErrors as real, until } from './con-api.mjs';

const SITE = path.join(os.tmpdir(), 'curso-sitio-con-api');
const PASSWORD = 'contraseña de prueba';
const ctx = await setup('sitio', { origins: ['http://curso.test'], siteUrl: 'http://curso.test', secureCookie: false });
const skip = ctx.skip;
let browser;

before(async () => {
  if (skip) return;
  await buildWithApi(SITE);
  browser = await launch();
});
after(async () => {
  await browser?.close();
  await ctx.close?.();
});

const mail = (to, kind) => until(() => { try { return tokenFrom(ctx.outbox, to, kind); } catch { return null; } }, `correo ${kind}`);
const progress = async email => {
  const [rows] = await ctx.db.query('SELECT p.lesson_slug FROM lesson_progress p JOIN users u ON u.id = p.user_id WHERE u.email = ? AND p.completed = 1 ORDER BY 1', [email]);
  return rows.map(r => r.lesson_slug).join(',');
};

async function open(start = '/') {
  const c = await openCourse(browser, SITE, { api: device(ctx.app), start });
  const page = c.page;
  const account = page.locator('#cuenta');
  return {
    ...c, account,
    link: page.locator('nav a.acct'),
    field: (label, value) => account.getByLabel(label, { exact: true }).fill(value),
    press: name => account.getByRole('button', { name, exact: true }).click(),
    go: hash => page.evaluate(h => { location.hash = h; }, hash),
    waitText: (selector, text) => until(async () => (await page.locator(selector).first().textContent().catch(() => '')).includes(text), text),
    mark: async id => {
      await openLesson(page, id);
      await page.locator(`#${id} .foot button`).click();
    },
  };
}

test('registro, confirmación y progreso guardado en el servidor y visto desde otro equipo', { skip }, async () => {
  const a = await open();
  await a.waitText('nav a.acct', 'Entrar o registrarse');
  // Progreso de antes de tener cuenta: se importa al confirmarla
  await a.mark('fundamentos');

  await a.link.click();
  await a.waitText('#cuenta h2', 'Entrar'); // la vista cambia con hashchange, después del clic
  await a.account.getByRole('link', { name: 'Crear una cuenta' }).click();
  await a.waitText('#cuenta h2', 'Crear una cuenta');
  await a.field('Correo electrónico', 'eva@prueba.es');
  await a.field('Contraseña (10 caracteres o más)', PASSWORD);
  await a.field('Nombre visible (opcional)', 'Eva');
  await a.account.getByLabel('Tengo 14 años o más').check();
  await a.press('Crear la cuenta');
  await a.waitText('#cuenta .msg.ok', 'Te hemos enviado un correo a eva@prueba.es');

  // El enlace del correo, con la contraseña: entra, y el token sale de la dirección
  await a.go('cuenta/verificar/' + await mail('eva@prueba.es', 'verificar'));
  await a.waitText('#cuenta h2', 'Confirmar la cuenta'); // la vista cambia con hashchange, después del clic
  await a.field('Contraseña', PASSWORD);
  await a.press('Confirmar');
  await a.waitText('#cuenta h2', 'Tu cuenta');
  assert.equal(await a.page.evaluate(() => location.hash), '#cuenta');
  await a.waitText('#cuenta', 'Cuenta confirmada. Ya has entrado.');
  assert.equal(await a.link.textContent(), 'Tu cuenta');
  assert.equal(await progress('eva@prueba.es'), 'fundamentos');

  // Con la sesión abierta, lo que se marca va al servidor
  await a.mark('pasivos');
  await until(async () => await progress('eva@prueba.es') === 'fundamentos,pasivos', 'pasivos en el servidor');

  // Otro equipo, sin nada en el navegador: al entrar aparece el progreso de la cuenta; lo desmarcado se desmarca
  const b = await open();
  assert.equal(await b.page.textContent('#ptxt'), '0 de 18 lecciones completadas');
  await b.go('cuenta');
  await b.field('Correo electrónico', 'eva@prueba.es');
  await b.field('Contraseña', PASSWORD);
  await b.press('Entrar');
  await b.waitText('#cuenta h2', 'Tu cuenta');
  await b.waitText('#ptxt', '2 de 18 lecciones completadas');
  await b.mark('pasivos');
  await until(async () => await progress('eva@prueba.es') === 'fundamentos', 'pasivos desmarcada');

  // De vuelta en el primero, al cargar manda lo guardado en la cuenta
  await a.page.reload();
  await a.waitText('nav a.acct', 'Tu cuenta');
  await a.waitText('#ptxt', '1 de 18 lecciones completadas');

  // Perfil: nombre, sesiones (cierra la del otro equipo), descarga de los datos
  await a.go('cuenta');
  await a.field('Nombre visible', 'Eva B.');
  await a.account.locator('form').filter({ hasText: 'Nombre visible' }).getByRole('button', { name: 'Guardar' }).click();
  await a.waitText('#cuenta', 'Guardado.');
  const [[u]] = await ctx.db.query("SELECT display_name, lang FROM users WHERE email = 'eva@prueba.es'");
  assert.deepEqual(u, { display_name: 'Eva B.', lang: 'es' });
  const sessions = a.account.locator('.sessions li');
  await until(async () => await sessions.count() === 2, 'dos sesiones');
  await sessions.filter({ has: a.page.getByRole('button', { name: 'Cerrar' }) }).getByRole('button').click();
  await until(async () => await sessions.count() === 1, 'una sesión');
  assert.match(await sessions.textContent(), /\(esta sesión\)/);
  const [download] = await Promise.all([a.page.waitForEvent('download'), a.press('Descargar mis datos')]);
  assert.equal(download.suggestedFilename(), 'mis-datos-curso-electronica.json');
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal(data.cuenta.email, 'eva@prueba.es');
  assert.deepEqual(data.progreso.filter(p => p.completada).map(p => p.leccion), ['fundamentos']);

  // El otro equipo ya no tiene sesión: al cargar, sin cuenta y con su progreso en el navegador
  await b.page.reload();
  await b.waitText('nav a.acct', 'Entrar o registrarse');

  // Salir: el progreso se queda en el navegador
  await a.press('Cerrar sesión');
  await a.waitText('#cuenta', 'Has cerrado la sesión.');
  await a.waitText('#cuenta h2', 'Entrar'); // la vista cambia con hashchange, después del clic
  assert.equal(await a.link.textContent(), 'Entrar o registrarse');
  assert.equal(await a.page.textContent('#ptxt'), '1 de 18 lecciones completadas');

  // Sin sesión, una lección más en este navegador: al volver a entrar se preguntará por ella
  await a.mark('pasivos');
  await a.go('cuenta');
  await a.waitText('#cuenta h2', 'Entrar');

  // Contraseña olvidada: el enlace del correo cambia la contraseña sin abrir sesión
  await a.account.getByRole('link', { name: 'He olvidado la contraseña' }).click();
  // La vista de acceso tiene el mismo campo de correo: sin esperar, se rellena la que está a punto de desaparecer
  await a.waitText('#cuenta h2', 'He olvidado la contraseña');
  await a.field('Correo electrónico', 'eva@prueba.es');
  await a.press('Enviar el enlace');
  await a.waitText('#cuenta .msg.ok', 'Si hay una cuenta con ese correo');
  await a.go('cuenta/contrasena/' + await mail('eva@prueba.es', 'contrasena'));
  await a.field('Contraseña nueva (10 caracteres o más)', 'otra contraseña larga');
  await a.press('Cambiar la contraseña');
  await a.waitText('#cuenta', 'Contraseña cambiada. Entra con la contraseña nueva.');
  assert.equal(await a.page.evaluate(() => location.hash), '#cuenta');
  assert.equal(await a.link.textContent(), 'Entrar o registrarse');
  assert.equal(await a.account.getByLabel('Correo electrónico', { exact: true }).inputValue(), 'eva@prueba.es');

  // Al entrar, pregunta por la lección que la cuenta no tiene: sin añadirla, manda la cuenta
  await a.field('Contraseña', 'otra contraseña larga');
  await a.press('Entrar');
  await a.waitText('#cuenta h2', 'Progreso de este navegador');
  await a.waitText('#cuenta', 'Este navegador tiene 1 lección completada que no está en tu cuenta.');
  await a.press('No, solo las de mi cuenta');
  await a.waitText('#cuenta h2', 'Tu cuenta');
  await a.waitText('#ptxt', '1 de 18 lecciones completadas');
  assert.equal(await progress('eva@prueba.es'), 'fundamentos');

  // Otra vez, añadiéndola
  await a.press('Cerrar sesión');
  await a.waitText('#cuenta h2', 'Entrar');
  await a.mark('pasivos');
  await a.go('cuenta');
  await a.waitText('#cuenta h2', 'Entrar');
  await a.field('Correo electrónico', 'eva@prueba.es');
  await a.field('Contraseña', 'otra contraseña larga');
  await a.press('Entrar');
  await a.waitText('#cuenta h2', 'Progreso de este navegador');
  await a.press('Sí, añadir');
  await a.waitText('#cuenta h2', 'Tu cuenta');
  assert.equal(await progress('eva@prueba.es'), 'fundamentos,pasivos');
  assert.equal(await a.page.textContent('#ptxt'), '2 de 18 lecciones completadas');

  // El enlace de cambiar la contraseña, abierto con la sesión abierta: la cierra también en el sitio
  await client(ctx.app, { origin: 'http://curso.test' }).post('/auth/password/forgot', { email: 'eva@prueba.es' });
  await a.go('cuenta/contrasena/' + await mail('eva@prueba.es', 'contrasena'));
  await a.waitText('#cuenta h2', 'Nueva contraseña');
  await a.field('Contraseña nueva (10 caracteres o más)', 'la tercera contraseña');
  await a.press('Cambiar la contraseña');
  await a.waitText('#cuenta', 'Contraseña cambiada. Entra con la contraseña nueva.');
  assert.equal(await a.link.textContent(), 'Entrar o registrarse');
  await a.field('Contraseña', 'la tercera contraseña');
  await a.press('Entrar');
  await a.waitText('#cuenta h2', 'Tu cuenta'); // el navegador no tiene nada que la cuenta no tenga: no pregunta

  // Borrar la cuenta: pide la contraseña y se lleva todo lo suyo
  await a.field('Escribe tu contraseña para confirmarlo', PASSWORD);
  await a.press('Borrar mi cuenta');
  await a.waitText('#cuenta .msg.ko', 'La contraseña no es correcta.');
  await a.field('Escribe tu contraseña para confirmarlo', 'la tercera contraseña');
  await a.press('Borrar mi cuenta');
  await a.waitText('#cuenta', 'Tu cuenta se ha borrado.');
  const [[{ n }]] = await ctx.db.query("SELECT COUNT(*) AS n FROM users WHERE email = 'eva@prueba.es'");
  assert.equal(n, 0);

  assert.deepEqual(real(a.errors), []);
  assert.deepEqual(real(b.errors), []);
  await a.close();
  await b.close();
});

test('errores de acceso: datos malos y cuenta sin confirmar', { skip }, async () => {
  const a = await open();
  await a.waitText('nav a.acct', 'Entrar o registrarse');
  await a.go('cuenta/registro');
  await a.field('Correo electrónico', 'leo@prueba.es');
  await a.field('Contraseña (10 caracteres o más)', PASSWORD);
  await a.account.getByLabel('Tengo 14 años o más').check();
  await a.press('Crear la cuenta');
  await a.waitText('#cuenta .msg.ok', 'leo@prueba.es');
  await a.go('cuenta');
  await a.waitText('#cuenta h2', 'Entrar');
  await a.field('Correo electrónico', 'leo@prueba.es');
  await a.field('Contraseña', 'no es esta contraseña');
  await a.press('Entrar');
  await a.waitText('#cuenta .msg.ko', 'El correo o la contraseña no son correctos.');
  await a.field('Contraseña', PASSWORD);
  await a.press('Entrar');
  // Sin confirmar, la contraseña buena da el mismo error, y por detrás sale otro enlace
  await a.waitText('#cuenta .msg.ko', 'confirma antes tu correo');
  await until(() => ctx.outbox.filter(m => m.to === 'leo@prueba.es' && m.kind === 'verificar').length === 2, 'otro enlace');
  await a.account.getByRole('link', { name: 'Pedir otro enlace' }).click();
  await a.waitText('#cuenta h2', 'Pedir otro enlace'); // la vista cambia con hashchange, después del clic
  // Un enlace que no vale
  await a.go('cuenta/verificar/' + 'x'.repeat(43));
  await a.field('Contraseña', PASSWORD);
  await a.press('Confirmar');
  await a.waitText('#cuenta .msg.ko', 'El enlace no es válido o ha caducado.');
  assert.deepEqual(real(a.errors), []);
  await a.close();
});

test('la cuenta en inglés', { skip }, async () => {
  const a = await open('/en/');
  await a.waitText('nav a.acct', 'Sign in or register');
  for (const hash of ['cuenta', 'cuenta/registro', 'cuenta/olvido', 'cuenta/reenviar', 'cuenta/verificar/' + 'x'.repeat(43)]) {
    await a.go(hash);
    assert.deepEqual(spanishIn(await a.account.innerText()), [], hash);
  }
  await a.go('cuenta/registro');
  await a.field('Email', 'tom@prueba.es');
  await a.field('Password (10 characters or more)', PASSWORD);
  await a.account.getByLabel('I am 14 or older').check();
  await a.press('Create account');
  await a.waitText('#cuenta .msg.ok', 'We have sent an email to tom@prueba.es');
  const [[u]] = await ctx.db.query("SELECT lang FROM users WHERE email = 'tom@prueba.es'");
  assert.equal(u.lang, 'en');
  assert.match((await mail('tom@prueba.es', 'verificar')), /^[\w-]{43}$/);
  assert.match(ctx.outbox.findLast(m => m.to === 'tom@prueba.es').link, /^http:\/\/curso\.test\/en\/#cuenta\/verificar\//);
  await a.close();
});

test('si la API no responde, no hay cuenta y el curso sigue igual', { skip }, async () => {
  const c = await openCourse(browser, SITE, { api: route => route.abort() });
  await c.page.evaluate(() => { location.hash = 'cuenta'; });
  await new Promise(r => setTimeout(r, 300));
  assert.equal(await c.page.locator('nav a.acct, #cuenta').count(), 0);
  assert.equal(await c.page.locator('#inicio.show').count(), 1);
  await c.close();
});
