// Lo que marca el multímetro en continuidad y el signo de la tensión entre las puntas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// El motor importa sus JSON como Vite, sin «with { type: 'json' }»: aquí se añade al cargarlos
registerHooks({
  load: (url, context, next) => next(url, url.endsWith('.json') ? { ...context, importAttributes: { type: 'json' } } : context),
});
const { between, dconv } = await import('../src/measure.js');
const { translator } = await import('../src/i18n.js');

const t = translator('es');

test('en continuidad una unión no marca voltios', () => {
  const [screen, text, , beep] = dconv(['0.60 V', 'BD1: 0,6 V en cada diodo.', 0], 'ohm', t);
  assert.equal(screen, 'OL');
  assert.equal(beep, false);
  assert.match(text, /modo diodo/);
  assert.deepEqual(dconv(['0.00 V', 'Q1 en corto.', 0], 'ohm', t).filter((_, i) => i !== 1), ['0.0 Ω', 0, true]);
  assert.deepEqual(dconv(['0.2 Ω', 'Fusible.', 0], 'ohm', t).filter((_, i) => i !== 1), ['0.2 Ω', 0, true]);
});

test('en modo diodo la unión sigue marcando su caída', () => {
  assert.deepEqual(dconv(['0.60 V', 'BD1.', 0], 'dio', t).filter((_, i) => i !== 1), ['0.60 V', 0, false]);
});

test('en continua la tensión entre las puntas lleva signo; en alterna, no', () => {
  const f = d => d.toFixed(2);
  assert.match(between(0, 15.6, 'dc', f, t), /^-15\.60 V\|.*negativa/);
  assert.match(between(15.6, 0, 'dc', f, t), /^15\.60 V\|/);
  assert.match(between(0, 15.6, 'ac', f, t), /^15\.60 V\|/);
  assert.match(between(0, 0.04, 'dc', d => d.toFixed(1), t), /^0\.0 V\|/, 'sin «-0.0»');
});
