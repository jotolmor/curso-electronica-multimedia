// Convierte un documento de placa (JSON, ver packages/board-schema) en la configuración interna que usa el motor:
// las expresiones pasan a funciones del estado S, los textos al idioma pedido y las formas a funciones mk(grupo, K).
// El documento debe haber pasado el validador; aquí solo se analiza lo necesario para ejecutarlo.
import * as THREE from 'three';
import { parse, parseTemplate, scope } from './expr.js';
import { translator } from './i18n.js';
import { SHAPES } from './shapes.js';

export function compileBoard(doc, lang = 'es') {
  const tx = t => (t ? t[lang] ?? t.es : undefined);

  /* Espacio de nombres de las expresiones: estado, averías, variables y condiciones */
  const defs = {};
  for (const [k, src] of Object.entries(doc.vars || {})) defs[k] = parse(src);
  for (const [k, src] of Object.entries(doc.conditions)) defs[k] = parse(src);
  const faultVars = doc.faultVars || {};
  const faultSet = Object.fromEntries(doc.faults.map(f => [f.id, f.set || {}]));
  const stateKeys = new Set(Object.keys(doc.state));
  const base = S => name => {
    if (name === 'f') return S.f;
    if (name === 'time') return S.time;
    if (name === 'v') return S.v ?? 0; // sin bulk vale siempre 0
    if (stateKeys.has(name)) return S[name];
    if (Object.hasOwn(faultVars, name)) {
      const set = faultSet[S.f];
      return set && Object.hasOwn(set, name) ? set[name] : faultVars[name];
    }
    return undefined;
  };
  const env = S => scope(defs, base(S));
  const expr = src => {
    const e = parse(src);
    return S => e.run(env(S));
  };
  const test = src => {
    const e = expr(src);
    return S => !!e(S);
  };

  /* Lecturas: «pantalla|explicación», como en las placas escritas en JavaScript */
  const noNames = () => { throw new Error('Una lectura sin tensión no puede usar nombres'); };
  const reading = r => {
    if (typeof r === 'string') return { screen: parseTemplate(r) };
    const t = tx(r.text);
    return { screen: parseTemplate(r.screen), text: t === undefined ? null : parseTemplate(t) };
  };
  const show = (r, get) => r.screen.run(get) + (r.text ? '|' + r.text.run(get) : '');
  const rules = list => (list || []).map(r => ({
    parts: r.parts && new Set(r.parts), when: r.when && parse(r.when), show: r.show && reading(r.show),
  }));
  const pick = (list, k, get) => list.find(r => (!r.parts || r.parts.has(k)) && (!r.when || r.when.run(get)));
  const table = bench => Object.fromEntries(Object.entries(bench).map(([f, row]) => [
    f, Object.fromEntries(Object.entries(row).map(([k, r]) => [k, show(reading(r), noNames)])),
  ]));

  const dc = rules(doc.readings.dc), ac = rules(doc.readings.ac);
  const across = doc.readings.across && { dc: rules(doc.readings.across.dc), ac: rules(doc.readings.across.ac) };

  const t = translator(lang);
  const c = {
    t, lang: t.lang,
    W: doc.size[0], D: doc.size[1], gnd: doc.gnd, seq: doc.seq, state: { ...doc.state },
    btns: doc.buttons.map(b => ({ k: b.k, a: tx(b.off), b: tx(b.on), ...(b.power && { pw: 1 }) })),
    ok: tx(doc.ok),
    live: test(doc.live),
    parts: doc.parts.map(p => ({
      k: p.k, ref: p.ref, name: tx(p.name), info: tx(p.info), bad: tx(p.bad), pr: tx(p.props),
      x: p.x, z: p.z, h: p.h, sz: p.size, ...(p.round && { rnd: 1 }), mk: shapeOf(p.shape),
    })),
    faults: Object.fromEntries(doc.faults.map(f => [f.id, { t: tx(f.title), es: f.title.es, c: f.part, x: tx(f.text) }])),
    IN: table(doc.in), OUT: table(doc.out),
    cd: Object.fromEntries(Object.keys(doc.conditions).map(k => [k, S => !!env(S)(k)])),
    nets: doc.nets.map(n => [n.path, n.width, n.kind, n.pads, n.volt, n.flow, n.node]),
    volt(k, m, S) {
      const get = env(S), r = pick(m === 'ac' ? ac : dc, k, get);
      return r ? show(r.show, get) : '----';
    },
  };
  if (across) {
    c.across = (k, m, S) => {
      const get = env(S), r = pick(across[m] || [], k, get);
      return r ? show(r.show, get) : null;
    };
  }
  if (doc.camera) c.camera = doc.camera;
  if (doc.meter) c.meter = doc.meter;
  if (doc.decimals !== undefined) c.decimals = doc.decimals;
  if (doc.dangerInRed !== undefined) c.dangerInRed = doc.dangerInRed;
  if (doc.jumpers) c.jp = doc.jumpers.map(j => (j.label ? [j.from, j.to, j.ref, j.label] : [j.from, j.to, j.ref]));
  if (doc.pads) c.pads = doc.pads;
  if (doc.texts) c.texts = Object.fromEntries(Object.entries(doc.texts).map(([k, t]) => [k, tx(t)]));

  if (doc.bulk) c.bulk = { volts: doc.bulk.volts, feeds: test(doc.bulk.feeds), tau: expr(doc.bulk.tau) };

  const iso = doc.isolation;
  if (iso) {
    const zoneOf = Object.fromEntries(doc.parts.map(p => [p.k, p.zone || 's']));
    const hot = (iso.hot || []).map(r => ({ parts: new Set(r.parts), when: parse(r.when) }));
    c.split = iso.split;
    c.zone = k => zoneOf[k];
    c.gndOf = which => (which === 'ent' ? iso.gnd.p : iso.gnd.s);
    c.hot = (k, S) => {
      const rs = hot.filter(r => r.parts.has(k));
      if (!rs.length) return false;
      const get = env(S);
      return rs.some(r => !!r.when.run(get));
    };
    if (iso.zones) c.zones = iso.zones.map(z => [tx(z.text), z.x3d, z.x2d, z.width]);
    if (iso.slot) c.slot = iso.slot;
  }

  /* Línea de estado: lista de [rótulo, valor] que el motor muestra como texto */
  if (doc.status) {
    const items = doc.status.map(s => ({
      label: tx(s.label),
      value: s.value.map(v => ({ when: v.when && parse(v.when), text: parseTemplate(tx(v.text)), tone: v.tone })),
    }));
    c.status = S => {
      const get = env(S);
      return items.map(s => {
        const v = s.value.find(w => !w.when || w.when.run(get));
        return v?.tone ? [s.label, v.text.run(get), v.tone] : [s.label, v ? v.text.run(get) : ''];
      });
    };
  }

  /* Animación: efectos y piezas que solo se ven con una condición */
  const effects = (doc.effects || []).map(e => ({ ...e, value: parse(e.value) }));
  const shown = [];
  doc.parts.forEach(p => p.shape.forEach(piece => {
    if (piece.visibleWhen) shown.push({ key: pieceKey(p.k, piece), when: parse(piece.visibleWhen) });
  }));
  if (effects.length || shown.length) {
    c.anim = (S, K) => {
      const get = env(S);
      for (const s of shown) K.keep.pieces[s.key].forEach(o => { o.visible = !!s.when.run(get); });
      for (const e of effects) {
        const v = e.value.run(get);
        if (e.prop === 'visible') K.keep.pieces[e.target].forEach(o => { o.visible = !!v; });
        else if (e.prop === 'color') K.keep.mats[e.target].color.setHex(parseInt(String(v).slice(1), 16));
        else K.keep.mats[e.target][e.prop] = v;
      }
    };
  }
  return c;
}

/* Clave con la que se guardan las mallas de una pieza: su id, o una propia si solo tiene visibleWhen */
const pieceKey = (k, piece) => piece.id ?? `${k}:${piece.visibleWhen}`;

/* Función mk(grupo, K) que dibuja la forma de un componente */
function shapeOf(shape) {
  return function mk(g, K) {
    K.keep.mats ??= {};
    K.keep.pieces ??= {};
    for (const piece of shape) {
      const list = piece.use ? SHAPES[piece.use].pieces(piece.params || {}) : [piece];
      const meshes = list.map(x => basic(x, g, K));
      if (piece.id || piece.visibleWhen) (K.keep.pieces[pieceKey(g.userData.key, piece)] ??= []).push(...meshes);
    }
  };
}

function material(m, K) {
  if (m === 'metal') return K.metal;
  if (m === 'black') return K.blk;
  if (typeof m === 'string') return K.M(hex(m));
  if (m.ref) return K.keep.mats[m.ref];
  const options = {};
  if (m.metalness !== undefined) options.metalness = m.metalness;
  if (m.roughness !== undefined) options.roughness = m.roughness;
  if (m.opacity !== undefined) Object.assign(options, { transparent: true, opacity: m.opacity });
  if (m.emissive !== undefined) options.emissive = hex(m.emissive);
  if (m.emissiveIntensity !== undefined) options.emissiveIntensity = m.emissiveIntensity;
  const made = K.M(hex(m.color), options);
  if (m.id) K.keep.mats[m.id] = made;
  return made;
}
const hex = s => parseInt(s.slice(1), 16);

function basic(x, g, K) {
  const mat = material(x.mat, K), [px, py, pz] = x.at || [0, 0, 0], a = x.args;
  let o;
  if (x.type === 'box') o = K.bx(a[0], a[1], a[2], mat, px, py, pz, g);
  else if (x.type === 'cyl') o = K.cyl(a[0], a[1], mat, px, py, pz, g, x.flat);
  else {
    const Geometry = { cylinder: THREE.CylinderGeometry, torus: THREE.TorusGeometry, sphere: THREE.SphereGeometry }[x.type];
    o = K.mesh(new Geometry(...a), mat, px, py, pz, g);
    if (x.flat) o.rotation.z = Math.PI / 2;
  }
  if (x.rot) o.rotation.set(...x.rot);
  if (x.scale) o.scale.set(...x.scale);
  return o;
}
