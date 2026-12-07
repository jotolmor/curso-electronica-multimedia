// Validador de los documentos de placa
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { validate } from '../src/index.js';

const base = JSON.parse(fs.readFileSync(new URL('./minima.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(base);

/* Aplica cambio a una copia de la placa mínima y devuelve sus errores como «ruta: mensaje» */
function errorsOf(change) {
  const doc = copy();
  change(doc);
  const r = validate(doc);
  assert.equal(r.ok, r.errors.length === 0);
  return r.errors.map(e => `${e.path}: ${e.message}`);
}
function rejects(change, expected) {
  const errors = errorsOf(change);
  assert.ok(errors.some(e => expected.test(e)), `se esperaba ${expected}, llegó:\n${errors.join('\n') || '(ningún error)'}`);
}

test('la placa mínima es válida', () => {
  assert.deepEqual(validate(copy()), { ok: true, errors: [] });
});

test('esquema: campos, tipos y textos', () => {
  rejects(d => { d.schema = 2; }, /^schema: debe ser 1/);
  rejects(d => { delete d.live; }, /falta el campo «live»/);
  rejects(d => { d.extra = 1; }, /campo no admitido «extra»/);
  rejects(d => { d.ok = 'texto suelto'; }, /^ok: /);
  rejects(d => { d.ok = { en: 'only english' }; }, /^ok: falta el campo «es»/);
  rejects(d => { d.ok.fr = 'non'; }, /campo no admitido «fr»/);
  rejects(d => { d.nets[0].kind = 'z'; }, /^nets\/0\/kind: debe ser uno de/);
  rejects(d => { d.parts[0].k = 'Con Mayúsculas'; }, /^parts\/0\/k: /);
  rejects(d => { d.size = [0, 4]; }, /^size\/0: /);
  rejects(d => { d.parts[1].shape[0].mat = 'red'; }, /^parts\/1\/shape\/0/);
  rejects(d => { d.parts[1].shape = [{ type: 'box', args: [1, 1, 1] }]; }, /con «type» falta el campo «mat»/);
});

test('referencias entre campos', () => {
  rejects(d => { d.seq.push('nada'); }, /^seq\/3: componente desconocido «nada»/);
  rejects(d => { d.parts[1].k = 'pwr'; }, /^parts\/1\/k: componente repetido «pwr»/);
  rejects(d => { d.faults[0].part = 'q1'; }, /^faults\/0\/part: componente desconocido/);
  rejects(d => { d.faults.push({ ...d.faults[0] }); }, /^faults\/1\/id: avería repetida/);
  rejects(d => { d.in.m9 = {}; }, /^in\/m9: avería desconocida «m9»/);
  rejects(d => { d.out[''].q1 = 'OL'; }, /^out\/\/q1: componente desconocido/);
  rejects(d => { d.buttons[0].k = 'ctl'; }, /^buttons\/0\/k: «ctl» no está en state/);
  rejects(d => { d.nets[0].volt = 'v12'; }, /^nets\/0\/volt: condición desconocida «v12»/);
  rejects(d => { d.nets[0].node = 'q1'; }, /^nets\/0\/node: componente desconocido/);
  rejects(d => { d.readings.dc[1].parts = ['q1']; }, /^readings\/dc\/1\/parts\/0: componente desconocido/);
  rejects(d => { d.faults[0].set = { short: true }; }, /«short» no está en faultVars/);
  rejects(d => { d.faults[0].set = { open: 'sí' }; }, /debe ser de tipo boolean/);
  rejects(d => { d.parts[0].zone = 'p'; }, /zone solo tiene sentido con isolation/);
});

test('nombres: reservados, repetidos y desconocidos', () => {
  rejects(d => { d.state.time = false; }, /^state\/time: «time» es un nombre reservado/);
  rejects(d => { d.vars.on = '1'; }, /^vars\/on: «on» ya está definido como interruptor/);
  rejects(d => { d.conditions.no = 'false'; }, /«no» está reservado/);
  rejects(d => { d.live = 'encendido'; }, /^live: nombre desconocido «encendido»/);
  rejects(d => { d.vars.v = '1'; }, /^vars\/v: «v» ya está definido como nombre del motor/);
  assert.deepEqual(errorsOf(d => { d.vars.x = 'v * 2'; }), [], 'v existe también sin bulk (vale 0)');
  assert.deepEqual(errorsOf(d => { d.bulk = { volts: 12, feeds: 'on', tau: '2' }; d.vars.x = 'v * 2'; }), []);
});

test('expresiones y plantillas', () => {
  rejects(d => { d.conditions.lit = 'v5 &&'; }, /^conditions\/lit: La expresión está incompleta/);
  rejects(d => { d.readings.dc[1].show.screen = '{fixed(vled 2)} V'; }, /^readings\/dc\/1\/show\/screen: Se esperaba «\)» dentro de \{…\}/);
  rejects(d => { d.readings.dc[1].show.text.en = '{vlde} V'; }, /^readings\/dc\/1\/show\/text\/en: nombre desconocido «vlde»/);
  rejects(d => { d.in[''].led = '{1.8 V'; }, /^in\/\/led: Falta cerrar la llave/);
  rejects(d => { d.in[''].led = '1.8 V|explicación'; }, /^in\/\/led: una lectura no puede contener «\|»/);
  rejects(d => { d.readings.ac[0].show.text.es = 'a|b'; }, /^readings\/ac\/0\/show\/text\/es: una lectura no puede contener/);
  rejects(d => { d.status[0].value[0].when = 'lit = 1'; }, /^status\/0\/value\/0\/when: Carácter no válido «=»/);
  rejects(d => { d.effects[0].value = 'eval(1)'; }, /^effects\/0\/value: Función desconocida «eval»/);
  rejects(d => { d.parts[2].shape[1].visibleWhen = "f == 'm1' ||"; }, /^parts\/2\/shape\/1\/visibleWhen: /);
});

test('dependencias circulares', () => {
  rejects(d => { d.conditions.v5 = 'lit'; }, /^conditions\/(v5|lit): dependencia circular: (v5 → lit → v5|lit → v5 → lit)/);
  rejects(d => { d.vars.a = 'b'; d.vars.b = 'a + 1'; }, /^vars\/a: dependencia circular: a → b → a/);
});

test('formas 3D y animación', () => {
  rejects(d => { d.parts[0].shape[0].use = 'transformador'; }, /forma desconocida «transformador». Disponibles: resistor, led, block/);
  rejects(d => { d.parts[1].shape[0].params.bands = ['#ffffff']; }, /^parts\/1\/shape\/0\/params: bands: de 3 a 6 colores/);
  rejects(d => { d.parts[0].shape.push({ type: 'box', args: [1, 1], mat: 'black' }); }, /box necesita de 3 a 3 números/);
  rejects(d => { d.parts[0].shape.push({ type: 'box', args: [1, 1, 1], mat: { ref: 'nada' } }); }, /material «nada» no definido antes/);
  rejects(d => { d.parts[0].shape.push({ type: 'box', args: [1, 1, 1], mat: { id: 'light', color: '#000000' } }); }, /material repetido «light»/);
  rejects(d => { d.parts[0].shape.push({ type: 'box', args: [1, 1, 1], mat: 'black', flat: true }); }, /flat solo sirve para cilindros/);
  assert.deepEqual(errorsOf(d => { d.parts[0].shape.push({ type: 'box', args: [1, 1, 1], mat: 'black', id: 'burn' }); }), [], 'varias piezas pueden compartir id');
  rejects(d => { d.effects[0].target = 'burn'; }, /no hay ningún material con id «burn»/);
  rejects(d => { d.effects.push({ target: 'light', prop: 'visible', value: 'true' }); }, /no hay ninguna pieza con id «light»/);
  assert.deepEqual(errorsOf(d => { d.effects.push({ target: 'burn', prop: 'visible', value: "f == 'm1'" }); }), []);
});

test('aislamiento', () => {
  const iso = d => {
    d.isolation = { split: 0, gnd: { p: [-2, 1], s: [2, 1] }, hot: [{ parts: ['pwr'], when: 'on' }], zones: [{ text: { es: 'PRIMARIO' }, x3d: -1, x2d: -1, width: 3 }] };
    d.parts[0].zone = 'p';
  };
  assert.deepEqual(errorsOf(iso), []);
  rejects(d => { iso(d); d.isolation.hot[0].parts = ['q1']; }, /^isolation\/hot\/0\/parts\/0: componente desconocido/);
  rejects(d => { iso(d); d.isolation.hot[0].when = 'on &&'; }, /^isolation\/hot\/0\/when: /);
  rejects(d => { iso(d); delete d.isolation.gnd; }, /falta el campo «gnd»/);
  assert.deepEqual(errorsOf(d => { iso(d); delete d.gnd; }), [], 'con isolation, gnd es opcional');
  rejects(d => { delete d.gnd; }, /falta el campo «gnd» \(solo se puede omitir con isolation\)/);
});

test('práctica: bloques como datos, un solo laboratorio y enlaces https', () => {
  const tx = es => ({ es, en: es });
  const practice = blocks => d => { d.practice = { title: tx('Placa'), blocks }; };
  const ok = [
    { kind: 'paragraph', text: tx('Texto') },
    { kind: 'table', head: [tx('A'), tx('B')], rows: [[tx('1'), tx('2')]] },
    { kind: 'warning', title: tx('Cuidado.'), text: tx('Red') },
    { kind: 'tip', text: tx('Consejo') },
    { kind: 'lab', id: 'labX' },
    { kind: 'sources', links: [{ text: tx('Hilo'), url: 'https://ejemplo.test/a?b=1' }], note: tx('Nota') },
    { kind: 'paragraph', text: tx('Pie'), small: true },
  ];
  assert.deepEqual(errorsOf(practice(ok)), []);
  rejects(practice(ok.filter(b => b.kind !== 'lab')), /^practice\/blocks: la práctica necesita un bloque «lab»/);
  rejects(practice([...ok, { kind: 'lab' }]), /^practice\/blocks: la práctica necesita un bloque «lab»/);
  rejects(practice([{ kind: 'lab' }, { kind: 'table', head: [tx('A'), tx('B')], rows: [[tx('1')]] }]), /^practice\/blocks\/1\/rows\/0: la fila tiene 1 celdas/);
  for (const url of ['http://ejemplo.test', 'javascript:alert(1)', 'https://a.test/"><script>']) {
    rejects(practice([{ kind: 'lab' }, { kind: 'sources', links: [{ text: tx('x'), url }] }]), /^practice\/blocks\/1/);
  }
  rejects(practice([{ kind: 'lab' }, { kind: 'html', text: tx('<b>no</b>') }]), /^practice\/blocks\/1/);
});

test('límites: una placa no puede colgar la pestaña', () => {
  const many = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['x' + i, 'on']));
  rejects(d => { Object.assign(d.vars, many(101)); }, /^vars: /);
  rejects(d => { Object.assign(d.conditions, many(101)); }, /^conditions: /);
  rejects(d => { for (let i = 0; i < 15; i++) d.vars['x' + i] = Array(700).fill('1').join('+'); }, /^vars: .*caracteres/);
  rejects(d => { d.size = [1e9, 4]; }, /^size\/0: /);
  rejects(d => { d.size = [10, 50]; }, /^size: /);
  rejects(d => { d.nets[0].path[0] = [1e9, 0]; }, /^nets\/0\/path\/0\/0: /);
  rejects(d => { d.nets[0].path = Array(1000).fill([0, 0]); }, /^nets\/0\/path: /);
  rejects(d => { d.parts[0].x = -1e9; }, /^parts\/0\/x: /);
  rejects(d => { d.pads = Array(10000).fill([0, 0]); }, /^pads: /);
  const shape = piece => d => { d.parts[1].shape = [{ mat: 'metal', ...piece }]; };
  rejects(shape({ type: 'sphere', args: [1, 100, 100] }), /\/args: /);
  rejects(shape({ type: 'torus', args: [1, 1, 100] }), /\/args: /);
  rejects(shape({ type: 'cylinder', args: [1, 1, 1, 100] }), /\/args: /);
  rejects(shape({ type: 'box', args: [1e9, 1, 1] }), /\/args/);
  rejects(d => { d.parts[1].shape = Array(50).fill({ type: 'box', args: [1, 1, 1], mat: 'metal' }); d.parts.push(...Array.from({ length: 20 }, (_, i) => ({ ...d.parts[1], k: 'z' + i }))); }, /^parts: .*piezas/);
});

test('nombres de Object.prototype prohibidos', () => {
  for (const n of ['__proto__', 'constructor', 'prototype', 'toString']) {
    const put = field => d => { d[field] = JSON.parse(`{${JSON.stringify(n)}: ${field === 'faultVars' || field === 'state' ? 'true' : '"on"'}}`); };
    for (const field of ['vars', 'conditions', 'faultVars', 'state']) rejects(put(field), new RegExp(`^${field}`));
  }
  rejects(d => { d.parts[0].k = 'constructor'; }, /^parts\/0\/k: /);
  rejects(d => { d.faults[0].id = 'prototype'; }, /^faults\/0\/id: /);
});

test('id del bloque lab: no puede pisar elementos del sitio', () => {
  const lab = id => d => { d.practice = { title: { es: 't' }, blocks: [{ kind: 'lab', id }] }; };
  for (const id of ['tip', 'modelos', 'labLin', 'labTr', 'labCon']) rejects(lab(id), /^practice\/blocks\/0\/id/);
});

test('nombre de la placa: cabe en la base', () => {
  rejects(d => { d.ficha.name.es = 'x'.repeat(201); }, /^ficha\/name\/es: /);
  rejects(d => { d.ficha.name.en = 'x'.repeat(201); }, /^ficha\/name\/en: /);
});

test('expresiones y plantillas se evalúan con el estado inicial y con cada avería', () => {
  rejects(d => { d.vars.vled = "'a' * 2"; d.status = [{ label: { es: 'V' }, value: [{ text: { es: '{vled}' } }] }]; }, /^status\/0\/value\/0.*número/);
  rejects(d => { d.vars.vled = "f == 'm1' ? round('x') : 0"; }, /^vars\/vled: .*número/);
  rejects(d => { d.out[''].r1 = '{on}'; }, /^out\/\/r1: .*nombres/);
});
