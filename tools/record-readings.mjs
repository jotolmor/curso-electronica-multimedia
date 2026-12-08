// Graba las lecturas de referencia de cada placa, o las compara con una copia del curso.
//
//   node tools/record-readings.mjs [placa...]                     graba desde private-boards/original (las placas
//                                                                  «(actual)», desde el sitio privado)
//   node tools/record-readings.mjs --comparar <html|carpeta> [placa...]
//   node tools/record-readings.mjs --desde <html|carpeta> --sobrescribir [placa...]
//                                                                  graba desde otra copia, por ejemplo apps/web/dist,
//                                                                  cuando el motor cambia a propósito lo que se lee
//                                                                  (sin placas nombradas, solo las públicas)
//
// Una grabación existente no se cambia salvo con --sobrescribir: es la referencia de toda la fase 1.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, launch } from './lib/browser.mjs';
import { PRIVATE_ORIGINAL, PUBLIC_BOARDS, compare, privateBoards, publishedBoards, record, stringify } from './lib/readings.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { comparar: { type: 'string' }, desde: { type: 'string' }, sobrescribir: { type: 'boolean' } },
});
// Con --desde y sin placas nombradas, solo las públicas: las privadas no están en las copias públicas
const boards = [...PUBLIC_BOARDS, ...publishedBoards(), ...privateBoards()]
  .filter(b => (positionals.length ? positionals.includes(b.nombre) : !(values.desde && b.privada)));
if (!boards.length) throw new Error('Ninguna placa con ese nombre.');

const browser = await launch();
try {
  for (const board of boards) {
    const t = Date.now(), source = values.comparar ?? values.desde ?? board.fuente ?? PRIVATE_ORIGINAL;
    if (!fs.existsSync(source)) throw new Error('No existe ' + source);
    const data = await record(browser, source, board);
    const exists = fs.existsSync(board.fixture);
    const { total, diffs } = compare(exists ? JSON.parse(fs.readFileSync(board.fixture, 'utf8')) : data, data);
    const time = ((Date.now() - t) / 1000).toFixed(0) + ' s';
    if (diffs.length) {
      console.log(`${board.nombre}: ${diffs.length} diferencias de ${total} (${time})`);
      diffs.slice(0, 10).forEach(d => console.log('  ' + d));
      process.exitCode = 1;
    } else {
      console.log(`${board.nombre}: ${total} lecturas y textos${exists ? ', sin diferencias' : ''} (${time})`);
    }
    if (!values.comparar && (!exists || (diffs.length && values.sobrescribir))) {
      fs.mkdirSync(path.dirname(board.fixture), { recursive: true });
      fs.writeFileSync(board.fixture, stringify(data));
      console.log('  grabado en ' + path.relative(ROOT, board.fixture));
      process.exitCode = 0;
    }
  }
} finally {
  await browser.close();
}
