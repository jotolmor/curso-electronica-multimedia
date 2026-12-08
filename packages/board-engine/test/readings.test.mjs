// Las placas del sitio construido miden exactamente lo mismo que la página original, y las placas reales publicadas
// lo mismo que sus lecturas grabadas (apps/web/src/placas-reales/<placa>/lecturas.json). Las placas privadas con
// referenciaSin se comparan además, completas, con sus lecturas actuales (ver privateBoards en tools/lib/readings.mjs).
// Requiere haber ejecutado antes «npm run build» (y «npm run build:privado»). Para ver más diferencias:
//   node tools/record-readings.mjs --comparar apps/web/dist
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { launch } from '../../../tools/lib/browser.mjs';
import { PUBLIC_BOARDS, compare, privateBoards, publishedBoards, record } from '../../../tools/lib/readings.mjs';

let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

// Las placas privadas solo están en el equipo del autor
for (const board of [...PUBLIC_BOARDS, ...publishedBoards(), ...privateBoards()]) {
  test(`lecturas de la placa ${board.nombre}`, async () => {
    const expected = JSON.parse(fs.readFileSync(board.fixture, 'utf8'));
    const { total, diffs } = compare(expected, await record(browser, board.sitio, board));
    assert.equal(diffs.length, 0, `${diffs.length} diferencias de ${total}:\n${diffs.slice(0, 5).join('\n')}`);
  });
}

test('la comparación detecta un cambio, una falta y un añadido', () => {
  const base = {
    modos: ['dc'], puntos: ['a', 'b'], pares: [], componentes: { a: 'A' }, textos: ['1 V', '2 V'],
    averias: { x: { titulo: 't', ficha: 'f', estados: { s: { estado: 'e', lecturas: { dc: [0, 1] } } }, extraidos: { dc: [0] } } },
  };
  const change = fn => { const c = structuredClone(base); fn(c); return compare(base, c).diffs.length; };
  assert.equal(change(() => {}), 0);
  assert.equal(change(c => {
    c.textos = ['2 V', '1 V'];
    c.averias.x.estados.s.lecturas.dc = [1, 0];
    c.averias.x.extraidos.dc = [1];
  }), 0, 'el orden de los textos no importa');
  assert.equal(change(c => { c.averias.x.estados.s.lecturas.dc[1] = 0; }), 1);
  assert.equal(change(c => { c.averias.x.ficha = undefined; }), 1);
  assert.equal(change(c => { c.averias.x.reparacion = 'r'; }), 1);
});
