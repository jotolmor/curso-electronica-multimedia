// Lenguaje de expresiones de las placas
import assert from 'node:assert/strict';
import test from 'node:test';
import { ExprError, parse, parseTemplate, scope } from '../src/expr.js';

const vars = { f: 'f3', v: 321.6, plug: true, on: false, n: 0.68, k: 'led' };
const get = name => {
  if (!Object.hasOwn(vars, name)) throw new ExprError(`Nombre desconocido «${name}»`);
  return vars[name];
};
const run = src => parse(src).run(get);

test('números, cadenas y operadores con su prioridad', () => {
  assert.equal(run('1 + 2 * 3'), 7);
  assert.equal(run('(1 + 2) * 3'), 9);
  assert.equal(run('10 % 4 - 1'), 1);
  assert.equal(run('-2 * -3'), 6);
  assert.equal(run('7 / 2'), 3.5);
  assert.equal(run('.5 + 1e1'), 10.5);
  assert.equal(run("'a' + \"b\""), 'ab');
  assert.equal(run("round(v) + ' V'"), '322 V');
  assert.equal(run("'it\\'s'"), "it's");
});

test('lógica, comparaciones e in', () => {
  assert.equal(run("plug && f != 'f2'"), true);
  assert.equal(run('on || !plug'), false);
  assert.equal(run('v > 100 && v <= 322'), true);
  assert.equal(run("f in ['f1', 'f3']"), true);
  assert.equal(run("f in []"), false);
  assert.equal(run("!(f in ['f1'])"), true);
  assert.equal(run('1 + 1 == 2'), true);
  assert.equal(run("plug ? 'sí' : 'no'"), 'sí');
  assert.equal(run("f == 'f1' ? 1 : f == 'f3' ? 3 : 0"), 3);
  assert.equal(run('on && missing'), false, '&& no evalúa la derecha si no hace falta');
});

test('funciones', () => {
  assert.equal(run('min(n, 0.5, 2)'), 0.5);
  assert.equal(run('max(1, v)'), 321.6);
  assert.equal(run('floor(2.9) + abs(-1)'), 3);
  assert.equal(run('fixed(n, 2)'), '0.68');
  assert.equal(run('comma(fixed(n * 10, 1))'), '6,8');
});

test('plantillas', () => {
  assert.equal(parseTemplate('{round(v)} V|{comma(fixed(v, 1))} V').run(get), '322 V|321,6 V');
  assert.equal(parseTemplate('sin expresiones').run(get), 'sin expresiones');
  assert.equal(parseTemplate("{plug ? '}' : '{'}").run(get), '}');
  assert.deepEqual([...parseTemplate('{v} y {k}').names], ['v', 'k']);
  assert.throws(() => parseTemplate('{v'), /Falta cerrar la llave/);
  assert.throws(() => parseTemplate('v}'), /sin abrir/);
  assert.throws(() => parseTemplate('a {1 +} b'), /dentro de \{…\}.*posición 7/);
});

test('nombres usados', () => {
  assert.deepEqual([...parse("plug && f in ['f1', x] ? round(v) : y").names].sort(), ['f', 'plug', 'v', 'x', 'y']);
});

test('errores de sintaxis con su posición', () => {
  const cases = {
    '1 +': /incompleta/,
    '(1': /Se esperaba «\)»/,
    'a b': /Sobra «b»/,
    'a ? 1': /Se esperaba «:»/,
    '1 $ 2': /Carácter no válido «\$».*posición 3/,
    "'abc": /Falta cerrar la cadena/,
    'eval(1)': /Función desconocida «eval»/,
    'round(1, 2)': /no admite 2 argumentos/,
    '[1, 2]': /solo puede ir después de «in»/,
    'in [1]': /necesita algo a su izquierda/,
    '': /incompleta/,
  };
  for (const [src, error] of Object.entries(cases)) assert.throws(() => parse(src), error, src);
  assert.throws(() => parse(3), /debe ser un texto/);
});

test('no se puede salir del lenguaje', () => {
  for (const src of ['constructor', '__proto__', 'toString', 'globalThis', 'process']) {
    assert.throws(() => run(src), /desconocido/, src);
  }
  for (const src of ['a.b', 'a["b"]', 'a = 1', 'f()', '`x`', 'a; b', 'new X', '() => 1']) {
    assert.throws(() => parse(src), ExprError, src);
  }
  assert.throws(() => run("'a' - 1"), /Se esperaba un número/);
  assert.equal(run('fixed(v, 100)'), '321.600000', 'fixed limita los decimales a 6');
});

test('scope: definiciones perezosas y ciclos', () => {
  const defs = { a: parse('b + 1'), b: parse('x * 2'), loop: parse('loop2'), loop2: parse('loop') };
  const g = scope(defs, name => ({ x: 3 })[name]);
  assert.equal(g('a'), 7);
  assert.throws(() => g('loop'), /depende de sí mismo/);
  assert.throws(() => g('nada'), /desconocido «nada»/);
  assert.throws(() => scope({}, () => undefined)('constructor'), /desconocido/);
});

test('scope: cada variable se evalúa una sola vez por consulta (sin coste exponencial)', () => {
  const defs = {};
  for (let i = 1; i <= 18; i++) defs['a' + i] = parse(`a${i - 1} + a${i - 1}`);
  let reads = 0;
  const get = scope(defs, () => { reads++; return 1; });
  assert.equal(get('a18'), 2 ** 18);
  assert.equal(reads, 2); // las dos apariciones de a0 en a1
});

test('las cadenas y las plantillas tienen un tamaño máximo', () => {
  const defs = {};
  for (let i = 1; i <= 15; i++) defs['s' + i] = parse(`s${i - 1} + s${i - 1}`);
  assert.throws(() => scope(defs, () => 'x')('s15'), /demasiado larg/);
  assert.throws(() => parseTemplate('{s}'.repeat(100)).run(() => 'x'.repeat(900)), /demasiado larg/);
});
