// Los laboratorios del sitio construido se ven igual, píxel a píxel, que los de curso/index.html.
// Requiere «npm run build». Si algo cambia, deja las dos imágenes en capturas/diferencias/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, launch } from '../../../tools/lib/browser.mjs';
import { PUBLIC_BOARDS, privateBoards } from '../../../tools/lib/readings.mjs';
import { changedPixels, compareShots, shootLab, visibleText } from '../../../tools/lib/visual.mjs';

const outDir = board => path.join(ROOT, board.privada ? 'private-boards' : '', 'capturas/diferencias');
// La fuente conmutada tenía código propio. Con el motor común su HTML usa otros atributos, y en 3D cambian unas
// centésimas la barrera de aislamiento y la altura de las esferas de corriente: menos del 0,3 % de los píxeles.
const MIGRATED = { conmutada: 0.3 };
let browser;
before(async () => { browser = await launch(); });
after(() => browser?.close());

// Las grabaciones «(actual)» de las placas privadas no tienen página original con la que compararse
for (const board of [...PUBLIC_BOARDS, ...privateBoards().filter(b => b.referencia)]) {
  test(`aspecto de la placa ${board.nombre}`, async () => {
    const [a, b] = await Promise.all([
      shootLab(browser, board.privada ? board.fuente : path.join(ROOT, 'curso/index.html'), board),
      shootLab(browser, board.sitio, board),
    ]);
    assert.ok(Object.keys(a).length > 100);
    // La prueba no valdría nada si el 3D saliera en blanco
    assert.ok(new Set(Object.values(a).map(s => s['3D'])).size > 15, 'las vistas 3D no cambian entre situaciones');
    let diffs = compareShots(a, b);
    if (MIGRATED[board.nombre]) {
      const page = await browser.newPage();
      const real = await Promise.all(diffs.map(async d => (d.part === 'HTML' ? visibleText(d.antes) !== visibleText(d.ahora)
        : d.part !== '3D' || await changedPixels(page, d.antes, d.ahora) > MIGRATED[board.nombre])));
      await page.close();
      diffs = diffs.filter((_, i) => real[i]);
    }
    // Excepciones de una placa privada (grabacion.json, aspectoDistinto: { situación: motivo }): solo las vistas 2D
    // y 3D de esas situaciones, por ejemplo un parpadeo que ahora va con el reloj del motor y no con el de la página
    const except = board.aspectoDistinto ?? {};
    for (const name of Object.keys(except)) assert.ok(a[name], `la excepción «${name}» no es una situación de la prueba`);
    diffs = diffs.filter(d => !(except[d.name] && (d.part === '3D' || d.part === '2D')));
    for (const d of diffs.filter(d => d.part === '3D' || d.part === '2D').slice(0, 10)) {
      const OUT = outDir(board);
      fs.mkdirSync(OUT, { recursive: true });
      for (const k of ['antes', 'ahora']) {
        if (d[k]) fs.writeFileSync(path.join(OUT, `${board.nombre} ${d.name} ${d.part} ${k}.png`.replace(/[^\p{L}\d. ,-]/gu, '_')), Buffer.from(d[k].split(',')[1], 'base64'));
      }
    }
    assert.equal(diffs.length, 0, `${diffs.length} diferencias:\n${diffs.slice(0, 5).map(d => d.texto).join('\n')}`);
  });
}
