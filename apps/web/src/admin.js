// Panel de administración de las placas (apps/web/admin/, sin enlace desde el curso). Solo en español: es para quien
// mantiene el curso. Entra con una cuenta de rol «administrador» (tools/admin.mjs) y usa las rutas /admin de la API:
// subir una versión (se valida en la API), ver las versiones, publicar una, retirar la placa al instante o volver a
// publicarla, y el plan mínimo.
import { api, API } from './lib/api.js';

const panel = document.getElementById('panel');
const ESTADOS = { borrador: 'Borrador', publicada: 'Publicada', retirada: 'Retirada' };

function h(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children.filter(c => c != null && c !== false));
  return e;
}
const button = (text, onclick, className = 'ghost') => h('button', { type: 'button', className, onclick }, text);
const date = iso => new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
const failure = e => (e.code === 'sin_conexion' ? 'No hay conexión con la API.' : e.message || e.code);

function show(...content) {
  panel.replaceChildren(h('div', { className: 'eyebrow' }, 'Administración'), h('h1', {}, 'Panel de placas'), ...content);
}

/* Mensaje bajo una acción: ok o error, con la lista de detalles si la API la da */
function status() {
  const msg = h('div', { className: 'msg', role: 'status' });
  msg.say = (text, ok, details = []) => {
    msg.className = 'msg ' + (ok ? 'ok' : 'ko');
    msg.replaceChildren(text, ...(details.length ? [h('ul', {}, ...details.map(d => h('li', {}, h('code', {}, d.ruta), ': ', d.mensaje)))] : []));
  };
  return msg;
}

function login(message) {
  const msg = status();
  const email = h('input', { type: 'email', name: 'email', required: true, autocomplete: 'email' });
  const password = h('input', { type: 'password', name: 'password', required: true, autocomplete: 'current-password' });
  const form = h('form', { className: 'admin-form' },
    h('label', {}, 'Correo electrónico', email), h('label', {}, 'Contraseña', password),
    h('div', { className: 'foot' }, h('button', { type: 'submit' }, 'Entrar')), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    try {
      await api('POST', '/auth/login', { email: email.value, password: password.value });
      start();
    } catch (err) {
      msg.say(failure(err), false);
    }
  };
  show(message && h('p', { className: 'msg ko' }, message), form);
}

async function logout() {
  await api('POST', '/auth/logout').catch(() => {});
  login();
}

function upload(refresh) {
  const msg = status();
  const file = h('input', { type: 'file', accept: '.json,application/json', required: true });
  const note = h('input', { type: 'text', maxLength: 500, placeholder: 'Qué cambia en esta versión' });
  const form = h('form', { className: 'admin-form' },
    h('label', {}, 'Documento de la placa (placa.json)', file), h('label', {}, 'Nota', note),
    h('div', { className: 'foot' }, h('button', { type: 'submit' }, 'Subir versión')), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    try {
      const documento = await file.files[0].text();
      const r = await api('POST', '/admin/boards', { documento, ...(note.value.trim() && { nota: note.value.trim() }) });
      msg.say(r.sinCambios ? `«${r.slug}»: igual que la versión ${r.version}; no se ha subido nada.`
        : `«${r.slug}»: guardada la versión ${r.version}. No se sirve hasta que la publiques.`, true);
      form.reset();
      refresh();
    } catch (err) {
      msg.say(failure(err), false, err.details ?? []);
    }
  };
  return [h('h2', {}, 'Subir una versión'), form];
}

function boardRow(b, refresh) {
  const msg = status();
  const versions = h('div', { className: 'versions' });
  const act = fn => async () => {
    try {
      await fn();
      refresh();
    } catch (err) {
      msg.say(failure(err), false);
    }
  };
  async function listVersions() {
    if (versions.childElementCount) return versions.replaceChildren();
    const { versiones } = await api('GET', `/admin/boards/${b.slug}/versions`);
    versions.append(h('table', {},
      h('tr', {}, ...['Versión', 'Subida', 'Nota', ''].map(t => h('th', {}, t))),
      ...versiones.map(v => h('tr', {},
        h('td', {}, String(v.version), v.version === b.versionPublicada ? ' (publicada)' : ''),
        h('td', {}, date(v.creada), ' · ', v.subidaPor ?? ''),
        h('td', {}, v.nota ?? ''),
        h('td', {},
          v.version === b.versionPublicada && b.estado === 'publicada' ? null
            : button('Publicar esta', act(() => api('POST', `/admin/boards/${b.slug}/publish`, { version: v.version }))),
          ' ', h('a', { href: `${API}/admin/boards/${b.slug}/versions/${v.version}`, download: `${b.slug}-v${v.version}.json` }, 'Descargar'))))));
  }
  const plan = h('input', { type: 'text', value: b.planMinimo, maxLength: 32, size: 10, ariaLabel: 'Plan mínimo' });
  const row = h('tr', {},
    h('td', {}, h('b', {}, b.nombre.es), h('br'), h('code', {}, b.slug)),
    h('td', { className: 'estado' }, ESTADOS[b.estado], b.versionPublicada ? ` · v${b.versionPublicada}` : ''),
    h('td', {}, `v${b.ultimaVersion ?? '—'}`),
    h('td', {}, plan, ' ', button('Cambiar', act(() => api('PATCH', `/admin/boards/${b.slug}`, { planMinimo: plan.value.trim() })))),
    h('td', {},
      b.estado === 'publicada' ? button('Retirar', act(() => api('PATCH', `/admin/boards/${b.slug}`, { estado: 'retirada' })), 'danger')
        : b.versionPublicada ? button('Volver a publicar', act(() => api('PATCH', `/admin/boards/${b.slug}`, { estado: 'publicada' }))) : null,
      ' ', button('Versiones', () => listVersions().catch(err => msg.say(failure(err), false))), msg, versions));
  row.dataset.placa = b.slug;
  return row;
}

async function start() {
  if (!API) return show(h('p', {}, 'Este sitio se ha construido sin API (VITE_API_URL), así que no hay panel.'));
  let session;
  try {
    session = await api('GET', '/auth/session');
  } catch (err) {
    return show(h('p', { className: 'msg ko' }, failure(err)));
  }
  if (!session.usuario) return login();
  if (session.usuario.rol !== 'administrador') {
    return show(h('p', { className: 'msg ko' }, `La cuenta ${session.usuario.email} no es de administrador.`), button('Cerrar sesión', logout));
  }
  const table = h('table', { className: 'boards' });
  async function refresh() {
    const list = await api('GET', '/admin/boards');
    table.replaceChildren(h('tr', {}, ...['Placa', 'Estado', 'Última', 'Plan mínimo', ''].map(t => h('th', {}, t))),
      ...list.map(b => boardRow(b, refresh)));
    if (!list.length) table.append(h('tr', {}, h('td', { colSpan: 5 }, 'Todavía no hay placas.')));
  }
  show(h('p', {}, `Has entrado como ${session.usuario.email}. `, button('Cerrar sesión', logout)),
    h('p', {}, 'Una placa retirada deja de servirse en el acto. Una versión nueva no se sirve hasta publicarla.'),
    ...upload(refresh), h('h2', {}, 'Placas'), h('div', { className: 'tw' }, table));
  await refresh();
}

start();
