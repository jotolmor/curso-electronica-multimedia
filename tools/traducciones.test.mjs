// Las traducciones al inglés están completas, al día con el español, sin español olvidado y con el glosario.
// Si falla porque el español ha cambiado: actualiza el inglés y sella con «node tools/traducciones.mjs --sellar RUTA».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check, inventory, spanishIn } from './lib/traducciones.mjs';

test('cada traducción existe, está sellada con el español actual y respeta el glosario', () => {
  const results = check();
  // 19 lecciones, cuestionarios, página, 2 datos de simuladores, 2 diccionarios y 3 placas (más las privadas, si están)
  assert.ok(results.filter(r => !r.privada).length >= 28, 'faltan piezas en el inventario');
  const bad = results.filter(r => r.problemas.length);
  assert.equal(bad.length, 0, bad.map(r => `${r.en}:\n    ${r.problemas.join('\n    ')}`).join('\n'));
});

test('todas las lecciones, los diccionarios y las placas públicas tienen traducción', () => {
  const ens = inventory().map(i => i.en);
  for (const f of ['apps/web/src/lessons/en/00-inicio.html', 'apps/web/src/lessons/en/cuestionarios.js', 'apps/web/en/index.html',
    'apps/web/src/i18n/en.json', 'packages/board-engine/src/en.json', 'apps/web/src/boards/lineal.json#en']) assert.ok(ens.includes(f), f);
});

test('el detector de español no deja pasar un texto sin traducir', () => {
  assert.deepEqual(spanishIn('Pulsa el botón para medir'), ['pulsa', 'el', 'para']);
  assert.deepEqual(spanishIn('Click the button to measure the voltage'), []);
});
