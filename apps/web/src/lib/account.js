// Cuenta (opcional): registro, acceso, verificación del correo, contraseña olvidada y perfil. Vive en #cuenta y sus
// rutas: #cuenta/registro, #cuenta/olvido, #cuenta/reenviar y las de los enlaces de los correos, #cuenta/verificar/<token>
// y #cuenta/contrasena/<token>. Si la API no está o no responde, no aparece nada y el curso sigue igual, con el progreso
// en el navegador. Con la sesión abierta, el progreso se guarda también en el servidor.
import { api, API } from './api.js';
import { LOCALE, lang, t } from './i18n.js';
import { addView } from './navigation.js';
import { completed, replaceProgress, syncWith } from './progress.js';

let user = null; // perfil de la cuenta con la sesión abierta
let notice = ''; // aviso para la próxima vista (por ejemplo, «Has cerrado la sesión»)
let section, link;

/* Si hay sesión abierta (para guardar los intentos de los laboratorios) */
export const signedIn = () => !!user;

const ERRORS = {
  sin_conexion: t('No hay conexión con el servidor. Prueba de nuevo más tarde.'),
  // El mismo error con una cuenta sin confirmar: la API no dice si existe
  credenciales_incorrectas: t('El correo o la contraseña no son correctos. Si acabas de registrarte, confirma antes tu correo con el enlace que te enviamos.'),
  contrasena_incorrecta: t('La contraseña no es correcta.'),
  enlace_no_valido: t('El enlace no es válido o ha caducado.'),
  demasiados_intentos: t('Demasiados intentos. Prueba dentro de 15 minutos.'),
  demasiadas_peticiones: t('Demasiadas peticiones. Prueba de nuevo dentro de un rato.'),
  correo_no_enviado: t('No se ha podido enviar el correo. Prueba de nuevo más tarde.'),
  sin_sesion: t('La sesión se ha cerrado. Vuelve a entrar.'),
  entrada_no_valida: t('Revisa los datos del formulario.'),
};
const errorText = e => ERRORS[e.code] ?? t('No se ha podido completar. Prueba de nuevo más tarde.');

/* h('p', { className: 'sub' }, 'texto', otroElemento): los textos siempre como texto, nunca como HTML */
function h(tag, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children.filter(c => c != null && c !== false));
  return el;
}
const go = (hash, text) => h('a', { href: '#' + hash }, text);
const input = (name, type, label, props = {}) => h('label', {}, label, h('input', { name, type, required: true, ...props }));
const email = (props = {}) => input('email', 'email', t('Correo electrónico'), { autocomplete: 'email', maxLength: 254, ...props });
const newPassword = label => input('password', 'password', label, { autocomplete: 'new-password', minLength: 10, maxLength: 200 });
const date = iso => new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });

/* Formulario con su botón y su línea de mensajes. action(datos, say) hace el envío; si falla, sale el error. */
function form(fields, button, action) {
  const msg = h('p', { className: 'msg', role: 'status' });
  const submit = h('button', { type: 'submit' }, button);
  const say = (text, ok, ...extra) => {
    msg.className = 'msg ' + (ok ? 'ok' : 'ko');
    msg.replaceChildren(text, ...extra);
  };
  const f = h('form', {}, ...fields, h('div', { className: 'foot' }, submit), msg);
  f.onsubmit = async e => {
    e.preventDefault();
    submit.disabled = true;
    msg.replaceChildren();
    try {
      await action(Object.fromEntries(new FormData(f)), say, f);
    } catch (err) {
      if (err.code === 'sin_sesion') disconnected();
      say(errorText(err), false, ...(err.code === 'credenciales_incorrectas' ? [' ', go('cuenta/reenviar', t('Pedir otro enlace'))] : []));
    }
    submit.disabled = false;
  };
  return f;
}

/* Pone una vista: título, aviso pendiente y contenido */
function view(title, ...content) {
  const heading = h('h2', { tabIndex: -1 }, title);
  section.replaceChildren(h('div', { className: 'eyebrow' }, t('Cuenta')), heading,
    notice && h('p', { className: 'msg ok', role: 'status' }, notice), ...content);
  notice = '';
  heading.focus({ preventScroll: true });
}

/* ---- Sesión y progreso ---- */

const fromServer = p => Object.fromEntries(Object.keys(p.lecciones).map(id => [id, true]));
let queue = Promise.resolve();

function connected(profile) {
  user = profile;
  link.textContent = t('Tu cuenta');
  // Cada cambio va al servidor en orden; si la sesión ha caducado, se deja de enviar
  syncWith((id, done) => {
    queue = queue.then(() => api('PUT', `/progress/lessons/${encodeURIComponent(id)}`, { completada: done }))
      .catch(e => { if (e.code === 'sin_sesion') disconnected(); });
  });
}

function disconnected() {
  user = null;
  link.textContent = t('Entrar o registrarse');
  syncWith(null);
}

/* Lecciones completadas en este navegador que existen en el curso (puede haber de versiones anteriores) */
const localLessons = () => Object.fromEntries(Object.keys(completed())
  .filter(id => /^[\w-]{1,64}$/.test(id) && document.getElementById(id)?.matches('section.mod')).slice(0, 200).map(id => [id, true]));

/* Ya con la sesión abierta: perfil, aviso y vista de la cuenta */
async function signedInView(message) {
  connected(await api('GET', '/me'));
  notice = message;
  show([]);
}

/* Al confirmar la cuenta: el progreso del navegador pasa a la cuenta nueva, sin preguntar */
async function enterNew(message) {
  replaceProgress(fromServer(await api('POST', '/progress/import', { lecciones: localLessons() })));
  history.replaceState(null, '', '#cuenta'); // fuera de la dirección el token del enlace
  await signedInView(message);
}

/* Al entrar: si el navegador tiene lecciones que la cuenta no, se pregunta si se añaden (en un equipo compartido
   pueden ser de otra persona). Si no, manda lo guardado en la cuenta. */
async function enter() {
  const account = fromServer(await api('GET', '/progress'));
  const extra = Object.keys(localLessons()).filter(id => !account[id]);
  if (!extra.length) {
    replaceProgress(account);
    return signedInView('');
  }
  const add = h('button', { type: 'button' }, t('Sí, añadir'));
  const skip = h('button', { type: 'button', className: 'ghost' }, t('No, solo las de mi cuenta'));
  const msg = h('p', { className: 'msg', role: 'status' });
  const choose = async lessons => {
    add.disabled = skip.disabled = true;
    try {
      if (lessons) replaceProgress(fromServer(await api('POST', '/progress/import', { lecciones: lessons })));
      else replaceProgress(fromServer(await api('GET', '/progress')));
      await signedInView('');
    } catch (e) {
      if (e.code === 'sin_sesion') {
        disconnected();
        return show([]);
      }
      msg.className = 'msg ko';
      msg.textContent = errorText(e);
      add.disabled = skip.disabled = false;
    }
  };
  add.onclick = () => choose(localLessons());
  skip.onclick = () => choose(null);
  view(t('Progreso de este navegador'),
    h('p', {}, extra.length === 1
      ? t('Este navegador tiene 1 lección completada que no está en tu cuenta. ¿La añadimos a tu cuenta?')
      : t('Este navegador tiene {n} lecciones completadas que no están en tu cuenta. ¿Las añadimos a tu cuenta?', { n: extra.length })),
    h('p', { className: 'sub' }, t('Si este equipo lo usan otras personas, puede que no sean tuyas.')),
    h('div', { className: 'foot' }, add, skip), msg);
}

/* ---- Vistas sin sesión ---- */

function loginView(address = '') {
  view(t('Entrar'),
    h('p', {}, t('La cuenta es opcional. Sin ella, tu progreso se guarda en este navegador; con ella, se guarda también en el servidor y lo ves en cualquier equipo donde entres.')),
    form([email({ value: address }), input('password', 'password', t('Contraseña'), { autocomplete: 'current-password', maxLength: 200 })], t('Entrar'),
      async d => {
        await api('POST', '/auth/login', { email: d.email, password: d.password });
        await enter();
      }),
    h('p', {}, go('cuenta/registro', t('Crear una cuenta')), ' · ', go('cuenta/olvido', t('He olvidado la contraseña'))));
}

function registerView() {
  view(t('Crear una cuenta'),
    form([
      email(),
      newPassword(t('Contraseña (10 caracteres o más)')),
      input('nombre', 'text', t('Nombre visible (opcional)'), { required: false, maxLength: 80, autocomplete: 'nickname' }),
      h('label', { className: 'check' }, h('input', { name: 'edad', type: 'checkbox', required: true }), t('Tengo 14 años o más')),
      h('p', { className: 'sub' }, t('Guardamos tu correo, tu contraseña cifrada, tu nombre visible si lo pones, tu idioma, tu progreso, tus intentos de reparación y tus sesiones abiertas, sin la dirección IP.')),
      // Relativo: cada idioma lleva a la suya. En otra pestaña, para no perder lo escrito
      h('p', { className: 'sub' }, h('a', { href: 'legal/privacidad.html', target: '_blank', rel: 'noopener' }, t('Leer la política de privacidad'))),
    ], t('Crear la cuenta'), async (d, say, f) => {
      await api('POST', '/auth/register', {
        email: d.email, password: d.password, idioma: lang, edad: true, ...(d.nombre.trim() && { nombre: d.nombre.trim() }),
      });
      f.replaceWith(h('p', { className: 'msg ok', role: 'status' },
        t('Te hemos enviado un correo a {email}. Abre el enlace que lleva para confirmar la cuenta; caduca en 7 días.', { email: d.email })));
    }),
    h('p', {}, go('cuenta', t('Ya tengo cuenta'))));
}

function verifyView(token) {
  view(t('Confirmar la cuenta'),
    h('p', {}, t('Escribe la contraseña que elegiste al registrarte.')),
    form([input('password', 'password', t('Contraseña'), { autocomplete: 'current-password', maxLength: 200 })], t('Confirmar'), async (d, say) => {
      try {
        await api('POST', '/auth/verify', { token, password: d.password });
      } catch (e) {
        if (e.code !== 'enlace_no_valido') throw e;
        return say(errorText(e), false, ' ', go('cuenta/reenviar', t('Pedir otro enlace')));
      }
      await enterNew(t('Cuenta confirmada. Ya has entrado.'));
    }));
}

function resetView(token) {
  view(t('Nueva contraseña'),
    form([newPassword(t('Contraseña nueva (10 caracteres o más)'))], t('Cambiar la contraseña'), async d => {
      // No abre sesión: se entra con la contraseña nueva, con el correo ya puesto
      const { email: address } = await api('POST', '/auth/password/reset', { token, password: d.password });
      history.replaceState(null, '', '#cuenta'); // fuera de la dirección el token del enlace
      disconnected(); // si este navegador tenía la sesión abierta, la API la ha cerrado
      notice = t('Contraseña cambiada. Entra con la contraseña nueva.');
      loginView(address);
    }));
}

function forgotView() {
  view(t('He olvidado la contraseña'),
    form([email()], t('Enviar el enlace'), async (d, say) => {
      await api('POST', '/auth/password/forgot', { email: d.email });
      say(t('Si hay una cuenta con ese correo, te hemos enviado un enlace para cambiar la contraseña. Caduca en 1 hora.'), true);
    }),
    h('p', {}, go('cuenta', t('Volver al acceso'))));
}

function resendView() {
  view(t('Pedir otro enlace'),
    form([email()], t('Enviar el enlace'), async (d, say) => {
      await api('POST', '/auth/verify/resend', { email: d.email });
      say(t('Si hay una cuenta sin confirmar con ese correo, te hemos enviado un enlace nuevo.'), true);
    }),
    h('p', {}, go('cuenta', t('Volver al acceso'))));
}

/* ---- Perfil ---- */

function profileView() {
  const sessions = h('ul', { className: 'sessions' });
  async function listSessions() {
    const list = await api('GET', '/me/sessions');
    sessions.replaceChildren(...list.map(s => h('li', {},
      h('span', {}, s.dispositivo ?? t('Navegador desconocido'), ' · ', t('última vez el {fecha}', { fecha: date(s.usada) })),
      s.actual ? h('span', { className: 'sub' }, t('(esta sesión)')) : h('button', {
        type: 'button', className: 'ghost', textContent: t('Cerrar'),
        onclick: async () => { await api('DELETE', `/me/sessions/${s.id}`).catch(() => {}); listSessions().catch(() => {}); },
      }))));
  }
  const language = h('select', { name: 'idioma' },
    h('option', { value: 'es', lang: 'es' }, 'Español'), h('option', { value: 'en', lang: 'en' }, 'English'));
  language.value = user.idioma;
  const exportButton = h('button', { type: 'button', className: 'ghost' }, t('Descargar mis datos'));
  const exportMsg = h('p', { className: 'msg', role: 'status' });
  exportButton.onclick = async () => {
    try {
      const data = await api('GET', '/me/export');
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      h('a', { href: url, download: 'mis-datos-curso-electronica.json' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      exportMsg.replaceChildren();
    } catch (e) {
      exportMsg.className = 'msg ko';
      exportMsg.textContent = errorText(e);
    }
  };
  const logout = h('button', { type: 'button', className: 'ghost' }, t('Cerrar sesión'));
  logout.onclick = async () => {
    await api('POST', '/auth/logout').catch(() => {});
    disconnected();
    notice = t('Has cerrado la sesión. Tu progreso sigue en este navegador.');
    show([]);
  };

  view(t('Tu cuenta'),
    h('p', {}, t('Has entrado como {email}. Tu progreso se guarda en tu cuenta y lo ves en cualquier equipo donde entres.', { email: user.email })),
    h('div', { className: 'foot' }, logout),

    h('h3', {}, t('Tus datos')),
    form([
      h('label', {}, t('Nombre visible'), h('input', { name: 'nombre', type: 'text', maxLength: 80, value: user.nombre ?? '', autocomplete: 'nickname' })),
      h('label', {}, t('Idioma de los correos'), language),
    ], t('Guardar'), async (d, say) => {
      user = await api('PATCH', '/me', { nombre: d.nombre.trim() || null, idioma: d.idioma });
      say(t('Guardado.'), true);
    }),

    h('h3', {}, t('Contraseña')),
    form([
      input('actual', 'password', t('Contraseña actual'), { autocomplete: 'current-password', maxLength: 200 }),
      newPassword(t('Contraseña nueva (10 caracteres o más)')),
    ], t('Cambiar la contraseña'), async (d, say, f) => {
      await api('PATCH', '/me', { contrasenaActual: d.actual, contrasenaNueva: d.password });
      f.reset();
      say(t('Contraseña cambiada. Se han cerrado tus demás sesiones.'), true);
      listSessions().catch(() => {});
    }),

    h('h3', {}, t('Sesiones abiertas')),
    sessions,

    h('h3', {}, t('Descargar tus datos')),
    h('p', {}, t('Todo lo que guardamos de tu cuenta, en un archivo JSON.')),
    h('div', { className: 'foot' }, exportButton), exportMsg,

    h('h3', {}, t('Borrar la cuenta')),
    h('p', {}, t('Se borran en el acto la cuenta, el progreso guardado en ella y sus sesiones. No se puede deshacer. El progreso de este navegador se queda en él.')),
    Object.assign(form([input('password', 'password', t('Escribe tu contraseña para confirmarlo'), { autocomplete: 'current-password', maxLength: 200 })],
      t('Borrar mi cuenta'), async d => {
        await api('DELETE', '/me', { contrasena: d.password });
        disconnected();
        notice = t('Tu cuenta se ha borrado.');
        show([]);
      }), { className: 'danger' }));
  listSessions().catch(() => {});
}

/* #cuenta/<qué>/<token> */
function show([what, token]) {
  if (what === 'verificar' && token) verifyView(token);
  else if (what === 'contrasena' && token) resetView(token);
  else if (what === 'registro' && !user) registerView();
  else if (what === 'olvido') forgotView();
  else if (what === 'reenviar') resendView();
  else if (user) profileView();
  else loginView();
}

export async function startAccount() {
  if (!API) return;
  let session;
  try {
    session = await api('GET', '/auth/session');
  } catch {
    return; // sin API, el curso sigue sin cuenta
  }
  section = h('section', { id: 'cuenta', className: 'view' });
  document.querySelector('main').append(section);
  link = h('a', { href: '#cuenta', className: 'acct' });
  document.querySelector('nav a.lang').after(link);
  if (session.usuario) {
    connected(session.usuario);
    // Con la sesión ya abierta, manda lo guardado en la cuenta (lo desmarcado en otro equipo queda desmarcado)
    try {
      replaceProgress(fromServer(await api('GET', '/progress')));
    } catch (e) {
      if (e.code === 'sin_sesion') disconnected();
    }
  } else disconnected();
  addView('cuenta', section, link, show);
}
