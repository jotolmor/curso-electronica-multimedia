// Validador de los documentos de placa: el esquema JSON y lo que el esquema no puede comprobar
// (referencias entre campos, expresiones, nombres, ciclos y formas 3D).
//
//   validate(doc) → { ok, errors: [{ path, message }] }
import { createRequire } from 'node:module';
import Ajv2020 from 'ajv/dist/2020.js';
import localize from 'ajv-i18n/localize/es/index.js';
import { parse, parseTemplate, scope } from '@curso/board-engine/expr';
import { SHAPES } from '@curso/board-engine/shapes';

const schema = createRequire(import.meta.url)('../board.schema.json');
export { schema };

const ajv = new Ajv2020({ allErrors: true, strict: true, allowUnionTypes: true, strictRequired: false });
const checkSchema = ajv.compile(schema);

/* Nombres que pone el motor en el estado y que una placa no puede usar */
const ENGINE_STATE = ['f', 'mode', 'sel', 'blk', 'rp', 'bp', 'act', 'ext', 'hold', 'last', 'mir', 'time', 'v', 'dis', 'fixed', 'rd'];

const LANGS = ['es', 'en'];

/* Topes que el esquema no puede expresar: el laboratorio recalcula las expresiones y dibuja las piezas en cada fotograma */
const MAX_EXPR_TOTAL = 20000; // caracteres de todas las variables y condiciones juntas
const MAX_PIECES = 600; // piezas 3D básicas de toda la placa

export function validate(doc) {
  if (!checkSchema(doc)) {
    localize(checkSchema.errors);
    return {
      ok: false,
      errors: checkSchema.errors.map(e => ({ path: e.instancePath.slice(1) || '(raíz)', message: describe(e) })),
    };
  }
  const errors = [];
  const err = (path, message) => errors.push({ path, message });
  semantic(doc, err);
  if (!errors.length) evaluate(doc, err); // solo con la placa ya coherente
  return { ok: errors.length === 0, errors };
}

function describe(e) {
  if (e.keyword === 'additionalProperties') return `campo no admitido «${e.params.additionalProperty}»`;
  if (e.keyword === 'required') return `falta el campo «${e.params.missingProperty}»`;
  if (e.keyword === 'enum') return 'debe ser uno de: ' + e.params.allowedValues.map(v => JSON.stringify(v)).join(', ');
  if (e.keyword === 'const') return 'debe ser ' + JSON.stringify(e.params.allowedValue);
  if (e.keyword === 'dependentRequired') return `con «${e.params.property}» falta el campo «${e.params.missingProperty}»`;
  return e.message;
}

function semantic(doc, err) {
  /* Componentes y averías */
  const parts = new Set();
  doc.parts.forEach((p, i) => {
    if (parts.has(p.k)) err(`parts/${i}/k`, `componente repetido «${p.k}»`);
    parts.add(p.k);
  });
  const faults = new Set();
  doc.faults.forEach((f, i) => {
    if (faults.has(f.id)) err(`faults/${i}/id`, `avería repetida «${f.id}»`);
    faults.add(f.id);
    if (!parts.has(f.part)) err(`faults/${i}/part`, `componente desconocido «${f.part}»`);
  });
  /* Práctica: un solo bloque lab, y tablas con tantas celdas por fila como columnas */
  if (doc.practice) {
    const blocks = doc.practice.blocks;
    if (blocks.filter(b => b.kind === 'lab').length !== 1) err('practice/blocks', 'la práctica necesita un bloque «lab», y solo uno');
    blocks.forEach((b, i) => b.kind === 'table' && b.rows.forEach((r, j) => {
      if (r.length !== b.head.length) err(`practice/blocks/${i}/rows/${j}`, `la fila tiene ${r.length} celdas y la tabla ${b.head.length} columnas`);
    }));
  }
  const part = (path, k) => { if (!parts.has(k)) err(path, `componente desconocido «${k}»`); };
  doc.seq.forEach((k, i) => part(`seq/${i}`, k));
  if (doc.size[1] / doc.size[0] > 4) err('size', 'el fondo no puede pasar de cuatro veces el ancho');
  const total = [...Object.values(doc.vars || {}), ...Object.values(doc.conditions)].reduce((n, src) => n + src.length, 0);
  if (total > MAX_EXPR_TOTAL) err(doc.vars ? 'vars' : 'conditions', `las variables y condiciones suman más de ${MAX_EXPR_TOTAL} caracteres`);

  /* Estado y nombres. Cada nombre pertenece a una sola categoría. */
  const owner = new Map();
  const declare = (name, kind, path) => {
    if (owner.has(name)) err(path, `«${name}» ya está definido como ${owner.get(name)}`);
    else owner.set(name, kind);
  };
  // v existe en todas las placas: sin bulk vale siempre 0, y una placa se puede comparar con y sin condensador
  // v existe en todas las placas: sin bulk vale siempre 0
  ['f', 'time', 'v'].forEach(n => owner.set(n, 'nombre del motor'));
  for (const k of Object.keys(doc.state)) {
    if (ENGINE_STATE.includes(k)) err(`state/${k}`, `«${k}» es un nombre reservado del motor`);
    else declare(k, 'interruptor', `state/${k}`);
  }
  for (const k of Object.keys(doc.faultVars || {})) declare(k, 'valor de avería', `faultVars/${k}`);
  for (const k of Object.keys(doc.vars || {})) declare(k, 'variable', `vars/${k}`);
  for (const k of Object.keys(doc.conditions)) {
    if (k === 'no') err(`conditions/no`, '«no» está reservado: significa «nunca»');
    else declare(k, 'condición', `conditions/${k}`);
  }

  doc.buttons.forEach((b, i) => {
    if (!Object.hasOwn(doc.state, b.k)) err(`buttons/${i}/k`, `«${b.k}» no está en state`);
  });

  doc.faults.forEach((f, i) => {
    for (const [k, v] of Object.entries(f.set || {})) {
      if (!Object.hasOwn(doc.faultVars || {}, k)) err(`faults/${i}/set/${k}`, `«${k}» no está en faultVars`);
      else if (typeof v !== typeof doc.faultVars[k]) err(`faults/${i}/set/${k}`, `debe ser de tipo ${typeof doc.faultVars[k]}, como en faultVars`);
    }
  });

  /* Expresiones y plantillas */
  const deps = {};
  const expr = (path, src, record) => {
    let e;
    try {
      e = parse(src);
    } catch (error) {
      err(path, error.message);
      return;
    }
    for (const n of e.names) if (!owner.has(n)) err(path, `nombre desconocido «${n}»`);
    if (record) deps[record] = e.names;
  };
  const template = (path, src, constant) => {
    let e;
    try {
      e = parseTemplate(src);
    } catch (error) {
      err(path, error.message);
      return;
    }
    for (const n of e.names) if (!owner.has(n)) err(path, `nombre desconocido «${n}»`);
    if (constant && e.names.size) err(path, 'una lectura sin tensión no puede usar nombres');
  };
  const text = (path, t, constant) => LANGS.forEach(l => t[l] !== undefined && template(`${path}/${l}`, t[l], constant));
  // El motor guarda las lecturas como «pantalla|explicación»: ninguna de las dos puede llevar «|»
  const bar = (path, s) => { if (s.includes('|')) err(path, 'una lectura no puede contener «|»'); };
  const reading = (path, r, constant) => {
    if (typeof r === 'string') {
      bar(path, r);
      return template(path, r, constant);
    }
    bar(`${path}/screen`, r.screen);
    template(`${path}/screen`, r.screen, constant);
    if (r.text) {
      LANGS.forEach(l => r.text[l] !== undefined && bar(`${path}/text/${l}`, r.text[l]));
      text(`${path}/text`, r.text, constant);
    }
  };

  expr('live', doc.live);
  for (const [k, src] of Object.entries(doc.vars || {})) expr(`vars/${k}`, src, k);
  for (const [k, src] of Object.entries(doc.conditions)) if (k !== 'no') expr(`conditions/${k}`, src, k);
  cycles(deps, n => (Object.hasOwn(doc.vars || {}, n) ? 'vars/' : 'conditions/') + n, err);

  const rules = (path, list) => list.forEach((r, i) => {
    (r.parts || []).forEach((k, j) => part(`${path}/${i}/parts/${j}`, k));
    if (r.when) expr(`${path}/${i}/when`, r.when);
    if (r.show) reading(`${path}/${i}/show`, r.show);
  });
  rules('readings/dc', doc.readings.dc);
  rules('readings/ac', doc.readings.ac);
  for (const m of ['dc', 'ac']) if (doc.readings.across?.[m]) rules(`readings/across/${m}`, doc.readings.across[m]);

  for (const side of ['in', 'out']) {
    for (const [f, table] of Object.entries(doc[side])) {
      if (f !== '' && !faults.has(f)) err(`${side}/${f}`, `avería desconocida «${f}»`);
      for (const [k, r] of Object.entries(table)) {
        part(`${side}/${f}/${k}`, k);
        reading(`${side}/${f}/${k}`, r, true);
      }
    }
  }

  (doc.status || []).forEach((s, i) => s.value.forEach((v, j) => {
    if (v.when) expr(`status/${i}/value/${j}/when`, v.when);
    text(`status/${i}/value/${j}/text`, v.text);
  }));

  if (doc.bulk) {
    expr('bulk/feeds', doc.bulk.feeds);
    expr('bulk/tau', doc.bulk.tau);
  }

  /* Pistas */
  doc.nets.forEach((n, i) => {
    for (const field of ['volt', 'flow']) {
      if (n[field] !== 'no' && !Object.hasOwn(doc.conditions, n[field])) err(`nets/${i}/${field}`, `condición desconocida «${n[field]}»`);
    }
    if (n.node !== 'g' && n.node !== 'x') part(`nets/${i}/node`, n.node);
  });

  /* Aislamiento */
  const iso = doc.isolation;
  if (!iso && !doc.gnd) err('(raíz)', 'falta el campo «gnd» (solo se puede omitir con isolation)');
  doc.parts.forEach((p, i) => {
    if (p.zone && !iso) err(`parts/${i}/zone`, 'zone solo tiene sentido con isolation');
  });
  if (iso) {
    (iso.hot || []).forEach((r, i) => {
      r.parts.forEach((k, j) => part(`isolation/hot/${i}/parts/${j}`, k));
      expr(`isolation/hot/${i}/when`, r.when);
    });
  }

  /* Formas 3D y animación */
  const materials = new Set(), pieces = new Set();
  let count = 0;
  doc.parts.forEach((p, i) => p.shape.forEach((piece, j) => {
    const path = `parts/${i}/shape/${j}`;
    let list = [piece];
    if (piece.use) {
      const shape = Object.hasOwn(SHAPES, piece.use) ? SHAPES[piece.use] : null;
      if (!shape) {
        err(`${path}/use`, `forma desconocida «${piece.use}». Disponibles: ${Object.keys(SHAPES).join(', ')}`);
        return;
      }
      const problems = shape.check(piece.params || {});
      problems.forEach(m => err(`${path}/params`, m));
      if (problems.length) return;
      list = shape.pieces(piece.params || {}).map(x => ({ ...x, id: piece.id, visibleWhen: piece.visibleWhen }));
    }
    count += list.length;
    for (const x of list) {
      checkArgs(path, x, err);
      const m = x.mat;
      if (m && typeof m === 'object' && m.ref && !materials.has(m.ref)) err(`${path}/mat/ref`, `material «${m.ref}» no definido antes`);
      if (m && typeof m === 'object' && m.id) {
        if (materials.has(m.id)) err(`${path}/mat/id`, `material repetido «${m.id}»; para compartirlo usa { "ref": "${m.id}" }`);
        materials.add(m.id);
      }
      if (x.flat && x.type !== 'cyl' && x.type !== 'cylinder') err(`${path}/flat`, 'flat solo sirve para cilindros');
      if (x.visibleWhen) expr(`${path}/visibleWhen`, x.visibleWhen);
    }
    if (piece.id) pieces.add(piece.id); // varias piezas con el mismo id se animan juntas
  }));
  if (count > MAX_PIECES) err('parts', `la placa tiene ${count} piezas 3D y el máximo son ${MAX_PIECES}`);
  (doc.effects || []).forEach((e, i) => {
    const isPiece = e.prop === 'visible';
    if (isPiece && !pieces.has(e.target)) err(`effects/${i}/target`, `no hay ninguna pieza con id «${e.target}»`);
    if (!isPiece && !materials.has(e.target)) err(`effects/${i}/target`, `no hay ningún material con id «${e.target}»`);
    expr(`effects/${i}/value`, e.value);
  });
}

const ARGS = { box: [3, 3], cyl: [2, 2], cylinder: [2, 8], torus: [2, 5], sphere: [1, 7] };
/* Posiciones de args que son número de segmentos de la geometría: los triángulos crecen con su producto */
const SEGMENTS = { cylinder: [3, 4], torus: [2, 3], sphere: [1, 2] };
const MAX_SEGMENTS = 64;
function checkArgs(path, x, err) {
  const [min, max] = ARGS[x.type];
  if (x.args.length < min || x.args.length > max) err(`${path}/args`, `${x.type} necesita de ${min} a ${max} números`);
  if (x.args.some(a => !Number.isFinite(a))) err(`${path}/args`, 'los argumentos deben ser números');
  if (SEGMENTS[x.type]?.some(i => x.args[i] > MAX_SEGMENTS)) err(`${path}/args`, `${x.type} admite como mucho ${MAX_SEGMENTS} segmentos`);
}

/* Ejecuta las expresiones y plantillas como lo hará el motor, con los interruptores como empiezan y todos puestos,
   sin avería y con cada una: así un error de tipos se ve al validar y no al abrir el laboratorio. */
function evaluate(doc, err) {
  const failed = new Set();
  const attempt = (path, fn) => {
    try {
      return fn();
    } catch (error) {
      if (!failed.has(path)) err(path, `${error.message} (al evaluarla)`);
      failed.add(path);
      return undefined;
    }
  };
  const defs = {};
  for (const [k, src] of Object.entries({ ...doc.vars, ...doc.conditions })) if (k !== 'no') defs[k] = parse(src);
  const faultVars = doc.faultVars || {};
  const compile = (path, src) => ({ path, e: parse(src) });
  const templates = (path, t) => LANGS.filter(l => t[l] !== undefined).map(l => ({ path: `${path}/${l}`, e: parseTemplate(t[l]) }));
  const rules = (path, list = []) => list.map((r, i) => ({
    parts: r.parts && new Set(r.parts),
    when: r.when && compile(`${path}/${i}/when`, r.when),
    show: typeof r.show === 'string'
      ? [{ path: `${path}/${i}/show`, e: parseTemplate(r.show) }]
      : r.show ? [{ path: `${path}/${i}/show/screen`, e: parseTemplate(r.show.screen) }, ...templates(`${path}/${i}/show/text`, r.show.text || {})] : [],
  }));
  const lists = [
    rules('readings/dc', doc.readings.dc), rules('readings/ac', doc.readings.ac),
    rules('readings/across/dc', doc.readings.across?.dc), rules('readings/across/ac', doc.readings.across?.ac),
  ];
  const status = (doc.status || []).map((s, i) => s.value.map((v, j) => ({
    when: v.when && compile(`status/${i}/value/${j}/when`, v.when), show: templates(`status/${i}/value/${j}/text`, v.text),
  })));
  const always = [
    compile('live', doc.live),
    ...Object.keys(defs).map(k => compile(`${Object.hasOwn(doc.vars || {}, k) ? 'vars' : 'conditions'}/${k}`, k)),
    ...(doc.bulk ? [compile('bulk/feeds', doc.bulk.feeds), compile('bulk/tau', doc.bulk.tau)] : []),
    ...(doc.isolation?.hot || []).map((r, i) => compile(`isolation/hot/${i}/when`, r.when)),
    ...(doc.effects || []).map((e, i) => compile(`effects/${i}/value`, e.value)),
    ...doc.parts.flatMap((p, i) => p.shape.flatMap((x, j) => (x.visibleWhen ? [compile(`parts/${i}/shape/${j}/visibleWhen`, x.visibleWhen)] : []))),
  ];

  const on = Object.fromEntries(Object.keys(doc.state).map(k => [k, true]));
  for (const f of [{ id: '' }, ...doc.faults]) {
    for (const S of [{ ...doc.state, v: 0 }, { ...doc.state, ...on, v: doc.bulk?.volts ?? 0 }]) {
      const values = { ...faultVars, ...f.set, ...S, f: f.id, time: 0 };
      const get = scope(defs, name => (Object.hasOwn(values, name) ? values[name] : undefined));
      const done = new Map(); // cada condición de regla, una vez por estado
      const run = x => {
        if (!done.has(x)) done.set(x, attempt(x.path, () => x.e.run(get)));
        return done.get(x);
      };
      always.forEach(run);
      for (const list of lists) {
        for (const { k } of doc.parts) {
          list.find(r => (!r.parts || r.parts.has(k)) && (!r.when || run(r.when)))?.show.forEach(run);
        }
      }
      for (const value of status) value.find(v => !v.when || run(v.when))?.show.forEach(run);
    }
  }
}

/* Una variable o condición no puede depender de sí misma, ni directa ni indirectamente */
function cycles(deps, pathOf, err) {
  const state = {};
  const visit = (n, stack) => {
    if (state[n] === 2 || !deps[n]) return;
    if (state[n] === 1) {
      const loop = stack.slice(stack.indexOf(n));
      err(pathOf(n), 'dependencia circular: ' + [...loop, n].join(' → '));
      return;
    }
    state[n] = 1;
    for (const d of deps[n]) visit(d, [...stack, n]);
    state[n] = 2;
  };
  Object.keys(deps).forEach(n => visit(n, []));
}
