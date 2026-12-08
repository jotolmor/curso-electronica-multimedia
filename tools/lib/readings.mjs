// Graba todo lo que muestra el multímetro de una placa, manejándola como un alumno: pulsa los controles,
// los componentes y los puntos de soldadura, y lee lo que se dibuja en la pantalla. No conoce el código de
// la página, así que sirve igual para la página original y para las versiones nuevas del motor.
import fs from 'node:fs';
import { availableParallelism } from 'node:os';
import path from 'node:path';
import { ROOT, TALL, openCourse, openLesson } from './browser.mjs';

export const PUBLIC_BOARDS = [
  { nombre: 'conmutada', seccion: 'seguridad', raiz: '#seguridad .sim', condensador: true },
  { nombre: 'lineal', seccion: 'placa3d', raiz: '#labLin' },
  { nombre: 'transistor', seccion: 'placa3d', raiz: '#labTr' },
].map(b => ({ ...b, sitio: path.join(ROOT, 'apps/web/dist'), fixture: path.join(ROOT, 'packages/board-engine/test/fixtures', b.nombre + '.json') }));

// Placas reales publicadas (apps/web/src/placas-reales/<placa>/): se graban del sitio que se publica, y sus lecturas
// están en lecturas.json, en la misma carpeta. grabacion.json dice dónde se montan.
export const PUBLISHED_DIR = path.join(ROOT, 'apps/web/src/placas-reales');
export function publishedBoards() {
  if (!fs.existsSync(PUBLISHED_DIR)) return [];
  return fs.readdirSync(PUBLISHED_DIR)
    .filter(d => fs.existsSync(path.join(PUBLISHED_DIR, d, 'grabacion.json')))
    .map(d => {
      const g = JSON.parse(fs.readFileSync(path.join(PUBLISHED_DIR, d, 'grabacion.json'), 'utf8'));
      const doc = JSON.parse(fs.readFileSync(path.join(PUBLISHED_DIR, d, 'placa.json'), 'utf8'));
      return {
        nombre: g.nombre + ' (actual)', seccion: g.seccion, raiz: g.raiz, publicada: true, condensador: 'bulk' in doc,
        sitio: path.join(ROOT, 'apps/web/dist'), fuente: path.join(ROOT, 'apps/web/dist'), fixture: path.join(PUBLISHED_DIR, d, 'lecturas.json'),
      };
    });
}

// Sitio con las placas privadas, de «npm run build:privado», el mismo con las placas como las grabó la página original,
// y página original completa
export const PRIVATE_SITE = path.join(ROOT, 'private-boards/sitio');
export const PRIVATE_REFERENCE_SITE = path.join(ROOT, 'private-boards/sitio-referencia');
export const PRIVATE_ORIGINAL = path.join(ROOT, 'private-boards/original/index.html');

// Cada placa privada describe cómo grabarla en private-boards/<placa>/grabacion.json. sitio es la copia que se compara
// con las lecturas grabadas y fuente, la página de la que se graban.
// Con referenciaSin (campos que la página original no tenía, por ejemplo bulk), la placa da dos grabaciones: la de
// referencia, de la página original, comparada con el sitio sin esos campos; y la de la placa completa, «(actual)»,
// grabada del propio sitio en fixtures/lecturas-actuales.json. Con bulk se graba también la carga del condensador.
export function privateBoards() {
  const base = path.join(ROOT, 'private-boards');
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base)
    .filter(d => fs.existsSync(path.join(base, d, 'grabacion.json')))
    .flatMap(d => {
      const g = JSON.parse(fs.readFileSync(path.join(base, d, 'grabacion.json'), 'utf8'));
      const reference = {
        ...g, privada: true, referencia: true, sitio: g.referenciaSin ? PRIVATE_REFERENCE_SITE : PRIVATE_SITE,
        fuente: PRIVATE_ORIGINAL, fixture: path.join(base, d, 'fixtures/lecturas.json'),
      };
      // Si la placa ya se publica, su grabación completa es la de publishedBoards()
      if (!g.referenciaSin || fs.existsSync(path.join(PUBLISHED_DIR, d))) return [reference];
      return [reference, {
        nombre: g.nombre + ' (actual)', seccion: g.seccion, raiz: g.raiz, privada: true, referencia: false,
        condensador: g.referenciaSin.includes('bulk'), sitio: PRIVATE_SITE, fuente: PRIVATE_SITE,
        fixture: path.join(base, d, 'fixtures/lecturas-actuales.json'),
      }];
    });
}

/* Antes de cargar la página: reloj y animación a mano, sonido contado y WebGL simulado */
function control() {
  const C = (window.__control = { t: 1000, raf: [], pitidos: 0 });
  performance.now = () => C.t;
  window.requestAnimationFrame = fn => C.raf.push(fn);
  window.cancelAnimationFrame = () => {};
  C.paso = (ms = 0) => {
    C.t += ms;
    const q = C.raf;
    C.raf = [];
    q.forEach(fn => fn(C.t));
  };
  const node = () => ({ connect() {}, frequency: {}, gain: {}, start() { C.pitidos++; }, stop() {} });
  window.AudioContext = window.webkitAudioContext = class {
    state = 'running'; currentTime = 0; destination = {};
    createOscillator() { return node(); }
    createGain() { return node(); }
    resume() {}
  };
  // WebGL simulado: acepta cualquier orden y no dibuja. La selección y las lecturas no dependen de él.
  const GL = window.WebGL2RenderingContext;
  const answers = {
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getContextAttributes: () => ({}),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getParameter: p => (p === GL.VERSION ? 'WebGL 2.0' : p === GL.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00'
      : p === GL.SCISSOR_BOX || p === GL.VIEWPORT ? [0, 0, 300, 150] : 16),
    getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getShaderParameter: () => true,
    getProgramParameter: (_, p) => (p === GL.LINK_STATUS ? true : 0),
    getUniformLocation: () => null, getAttribLocation: () => -1,
    getError: () => 0, isContextLost: () => false, checkFramebufferStatus: () => GL.FRAMEBUFFER_COMPLETE,
  };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    if (!/webgl/.test(type)) return getContext.call(this, type, ...rest);
    return new Proxy(Object.create(GL.prototype), {
      get: (_, p) => (p === 'canvas' ? this : typeof p === 'string' && typeof GL[p] === 'number' ? GL[p]
        : answers[p] ?? (/^create/.test(String(p)) ? () => ({}) : () => undefined)),
    });
  };
}

/* En la página: prepara el manejo de una placa */
function prepare({ raiz, condensador }) {
  const C = window.__control;
  const root = document.querySelector(raiz);
  const all = q => [...root.querySelectorAll(q)];
  const byText = re => {
    const b = all('button').filter(x => re.test(x.textContent));
    if (b.length !== 1) throw new Error(`${b.length} botones para ${re}`);
    return b[0];
  };
  const text = el => el.textContent.replace(/\s+/g, ' ').trim();
  // Los demás laboratorios de la lección se ocultan para que la página no los anime
  for (const s of document.querySelectorAll('.sim')) if (!s.contains(root) && !root.contains(s)) s.style.display = 'none';
  const canvas = all('canvas').find(c => c.width === 876);
  const ctx = canvas.getContext('2d');
  const status = all('.out').pop();
  const message = all('.msg').pop();
  const card = all('.tip').pop();
  const info = message.parentElement.querySelector('.msg + p');

  // Lo que dibuja el multímetro 2D, y dónde están las pastillas
  let seen = {}, arcs = [];
  ctx.fillText = function (t) {
    if (/^bold (26|34)px/.test(this.font) && this.textAlign === 'right') seen.disp = t;
    if (/PITIDO/.test(t)) seen.pitido = true;
    if (['V DC', 'V AC', 'CONTINUIDAD', 'DIODO'].includes(t)) seen.modo = t;
  };
  ctx.arc = (...a) => { arcs?.push(a); };
  // No hace falta pintar nada: solo se miran las órdenes de dibujo
  for (const m of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'bezierCurveTo', 'arcTo', 'rect', 'clip', 'fill', 'stroke', 'fillRect', 'strokeRect']) ctx[m] = () => {};

  const frame = () => { seen = {}; C.paso(); };
  const wait = seconds => { for (let i = 0; i < Math.round(seconds * 10); i++) C.paso(100); };
  const at = (type, [x, y]) => {
    const r = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: r.left + x / canvas.width * r.width, clientY: r.top + y / canvas.height * r.height }));
  };

  // Pastillas: un círculo con otro a 0,38 de su radio. Solo valen las que la página deja medir.
  frame();
  const tip = document.getElementById('tip');
  const pads = [];
  arcs.forEach((a, i) => {
    const b = arcs[i + 1];
    if (!b || a[0] !== b[0] || a[1] !== b[1] || Math.abs(b[2] - a[2] * 0.38) > 1e-9) return;
    if (pads.some(p => Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.01)) return;
    at('pointermove', a);
    if (/apoyar aquí la punta/.test(tip.textContent)) pads.push([a[0], a[1]]);
  });
  at('pointerleave', [0, 0]);
  arcs = null;

  const points = [
    ...all('li[data-s]').map(li => ({ id: li.getAttribute('data-s'), click: () => li.click() })),
    ...pads.map(p => ({ id: 'pad ' + p.map(v => v.toFixed(1)).join(','), click: () => at('click', p) })),
  ];
  const components = points.filter(p => !p.id.startsWith('pad '));
  const modes = ['dc', 'ac', 'ohm', 'dio'];
  const setMode = m => all(`button[data-m="${m}"]`)[0].click();
  const probe = p => all(`button[data-p="${p}"]`)[0].click();
  const autoBlack = () => byText(/^Negra a masa automática$/).click();

  const texts = [], index = new Map();
  const id = s => { if (!index.has(s)) { index.set(s, texts.length); texts.push(s); } return index.get(s); };
  function reading(mode) {
    const sound = C.pitidos > 0;
    frame(); frame(); // el canvas muestra la lectura un fotograma después
    if (seen.modo !== { dc: 'V DC', ac: 'V AC', ohm: 'CONTINUIDAD', dio: 'DIODO' }[mode]) throw new Error('modo inesperado: ' + seen.modo);
    if (!!seen.pitido !== sound) throw new Error('el sonido y el aviso PITIDO no coinciden: ' + text(message));
    return id([seen.disp, text(message), seen.pitido ? 'pitido' : '', message.className].join(' | '));
  }
  function measure(p, mode) { C.pitidos = 0; p.click(); return reading(mode); }
  function pair(a, b, mode) {
    probe('r'); a.click(); probe('b'); C.pitidos = 0; b.click();
    return reading(mode);
  }

  // Botones con dos posiciones (alimentar, encender...): se identifican por su texto en cada posición
  const toggles = all('[data-b], #sP').map(b => {
    const t = [text(b)]; b.click(); t.push(text(b)); b.click();
    if (text(b) !== t[0] || t[0] === t[1]) throw new Error('botón sin dos posiciones: ' + t);
    return { b, t };
  });
  const combos = toggles.reduce((acc, { t }) => acc.flatMap(c => t.map(x => [...c, x])), [[]]);
  const setCombo = c => toggles.forEach(({ b }, i) => { if (text(b) !== c[i]) b.click(); if (text(b) !== c[i]) throw new Error('no cambia: ' + c[i]); });
  const off = toggles.map(x => x.t[0]);
  const on = [toggles[0].t[1], ...toggles.slice(1).map(x => x.t[0])];
  const discharge = () => { setCombo(off); byText(/^Descargar condensador$/).click(); wait(5); };

  // Estados en los que se mide cada avería
  const states = condensador
    ? [
      { nombre: 'desenchufada y descargada', pares: true, entrar: () => {} },
      { nombre: 'enchufada', pares: true, entrar: () => { setCombo(on); wait(10); } },
      { nombre: 'desenchufada con el condensador cargado', pares: true, entrar: () => setCombo(off) },
    ]
    : combos.map(c => ({
      nombre: c.join(' · '),
      // Los pares se miden sin alimentación y con cada combinación de los demás botones alimentada
      pares: c[0] === on[0] || c.every((x, i) => x === off[i]),
      entrar: () => { setCombo(c); wait(0.1); },
    }));

  const select = all('select')[0];
  const faults = [...select.options].map(o => o.value);
  const setFault = f => { select.value = f; select.dispatchEvent(new Event('change', { bubbles: true })); };
  const perMode = fn => Object.fromEntries(modes.map(m => { setMode(m); return [m, fn(m)]; }));

  // Parejas: cada punto consigo mismo y con los dos siguientes de su tipo, y cada componente con una pastilla
  const padPoints = points.slice(components.length);
  const pairs = [];
  for (const g of [components, padPoints]) g.forEach((p, i) => [0, 1, 2].forEach(d => { if (g[i + d]) pairs.push([p, g[i + d]]); }));
  components.forEach((p, i) => { if (padPoints.length) pairs.push([p, padPoints[(i * 3) % padPoints.length]]); });

  function fault(f) {
    if (condensador) discharge(); else setCombo(off);
    // Las averías con ciclos de 1,5 y 4 s empiezan siempre en el mismo punto del ciclo
    C.t = Math.ceil(C.t / 12000) * 12000;
    C.paso();
    setFault(f);
    const out = { titulo: text(select.selectedOptions[0]), ficha: text(card), estados: {} };
    for (const s of states) {
      s.entrar();
      frame();
      const e = (out.estados[s.nombre] = { estado: text(status) });
      e.lecturas = perMode(m => points.map(p => measure(p, m)));
      if (s.pares) e.pares = perMode(m => pairs.map(([a, b]) => pair(a, b, m)));
      probe('r'); autoBlack();
    }
    if (condensador) discharge(); else setCombo(off);
    out.extraidos = Object.fromEntries(modes.map(m => [m, []]));
    for (const c of components) {
      c.click();
      byText(/^Extraer componente/).click();
      for (const m of modes) { C.pitidos = 0; setMode(m); out.extraidos[m].push(reading(m)); }
      byText(/^Volver a montar/).click();
    }
    if (f) { byText(/^Reparar la avería$/).click(); out.reparacion = text(card); }
    return out;
  }

  // Carga, descarga natural y descarga forzada del condensador principal
  function curve() {
    const L = [], note = s => { frame(); L.push(s + ': ' + text(status)); };
    const run = (name, n, step) => { for (let i = 1; i <= n; i++) { wait(step); note(`${name} ${(i * step).toFixed(1)} s`); } };
    discharge(); setFault(''); note('inicio');
    setCombo(on); run('enchufada', 10, 0.5);
    setCombo(off); run('desenchufada', 10, 2);
    byText(/^Descargar condensador$/).click(); run('descarga', 20, 0.1);
    return L;
  }

  window.__placa = {
    faults, fault, texts,
    header: () => ({
      modos: modes,
      puntos: points.map(p => p.id),
      pares: pairs.map(([a, b]) => a.id + ' / ' + b.id),
      componentes: Object.fromEntries(components.map(c => { c.click(); return [c.id, info ? text(info) : '']; })),
    }),
    curve: condensador ? curve : null,
  };
}

// Abre la placa en una página y graba las averías que le va dando next()
// board.api, si está, atiende las peticiones a la API (placas servidas por la API); no pasa a la página
async function worker(browser, target, { api, ...board }, next) {
  const { page, errors, close } = await openCourse(browser, target, { initScript: control, viewport: TALL, api });
  try {
    page.setDefaultTimeout(0);
    await openLesson(page, board.seccion);
    await page.evaluate(prepare, board);
    const header = await page.evaluate(() => window.__placa.header());
    const faults = await page.evaluate(() => window.__placa.faults);
    const done = new Map();
    let curva;
    for (let i = next(); i < faults.length; i = next()) {
      done.set(i, [faults[i] || 'sin avería', await page.evaluate(x => window.__placa.fault(x), faults[i])]);
      if (i === 0 && board.condensador) curva = await page.evaluate(() => window.__placa.curve());
    }
    const textos = await page.evaluate(() => window.__placa.texts);
    if (errors.length) throw new Error('Errores en la página:\n' + errors.join('\n'));
    return { header, done, textos, curva };
  } finally {
    await close();
  }
}

// El resultado no depende de cuántas páginas trabajen a la vez
export async function record(browser, target, board, { paginas = Math.max(1, Math.min(8, Math.floor(availableParallelism() / 2))) } = {}) {
  let n = 0;
  const parts = await Promise.all(Array.from({ length: paginas }, () => worker(browser, target, board, () => n++)));
  const textos = [], index = new Map();
  const out = { formato: 1, placa: board.nombre, ...parts[0].header, averias: {} };
  const all = parts.flatMap(p => [...p.done].map(([i, [name, data]]) => ({ i, name, data, textos: p.textos }))).sort((a, b) => a.i - b.i);
  for (const { name, data, textos: own } of all) {
    const remap = table => {
      for (const m of Object.keys(table)) table[m] = table[m].map(t => {
        if (!index.has(own[t])) { index.set(own[t], textos.length); textos.push(own[t]); }
        return index.get(own[t]);
      });
    };
    for (const e of Object.values(data.estados)) { remap(e.lecturas); if (e.pares) remap(e.pares); }
    remap(data.extraidos);
    out.averias[name] = data;
  }
  const curva = parts.find(p => p.curva)?.curva;
  if (curva) out.curva = curva;
  return { ...out, textos };
}

// Una línea por lista de índices: diferencias legibles y archivos pequeños
export function stringify(data) {
  return JSON.stringify(data, null, 1).replace(/\[\s*(\d+(?:,\s*\d+)*)\s*\]/g, (_, n) => '[' + n.replace(/\s+/g, '') + ']') + '\n';
}

// Convierte una grabación en pares «dónde» → «qué se lee», sin depender del orden de los textos
export function flatten(d) {
  const m = new Map();
  const list = (where, names, table) => {
    for (const [mode, idx] of Object.entries(table)) {
      if (idx.length !== names.length) throw new Error(`${where}: ${idx.length} lecturas para ${names.length} puntos`);
      idx.forEach((t, i) => m.set(`${where} > ${mode} > ${names[i]}`, d.textos[t]));
    }
  };
  const comps = Object.keys(d.componentes);
  for (const [k, v] of Object.entries(d.componentes)) m.set('componente > ' + k, v);
  for (const [f, a] of Object.entries(d.averias)) {
    for (const k of ['titulo', 'ficha', 'reparacion']) if (a[k] !== undefined) m.set(`${f} > ${k}`, a[k]);
    for (const [s, e] of Object.entries(a.estados)) {
      m.set(`${f} > ${s} > estado`, e.estado);
      list(`${f} > ${s}`, d.puntos, e.lecturas);
      if (e.pares) list(`${f} > ${s} > par`, d.pares, e.pares);
    }
    list(`${f} > extraído`, comps, a.extraidos);
  }
  (d.curva ?? []).forEach((v, i) => m.set('curva > ' + i, v));
  return m;
}

export function compare(expected, actual) {
  const a = flatten(expected), b = flatten(actual), diffs = [];
  for (const [k, v] of a) if (b.get(k) !== v) diffs.push(`${k}\n    antes: ${v}\n    ahora: ${b.get(k) ?? '(falta)'}`);
  for (const [k, v] of b) if (!a.has(k)) diffs.push(`${k}\n    antes: (no existía)\n    ahora: ${v}`);
  return { total: a.size, diffs };
}
