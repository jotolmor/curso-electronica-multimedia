// Escribe en la salida el documento guardado de una placa, tal como se subió:
//   node tools/board-download.mjs <id> [--version n] > placa.json
// Sin --version, la última. Credenciales en .env.
import { parseArgs } from 'node:util';
import { connect, dbError, downloadBoard } from './lib/db.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { version: { type: 'string' } } });
const version = values.version === undefined ? undefined : Number(values.version);
if (positionals.length !== 1 || (version !== undefined && !(Number.isInteger(version) && version > 0))) {
  console.error('Uso: node tools/board-download.mjs <id> [--version n]');
  process.exit(2);
}
let conn;
try {
  conn = await connect();
  const r = await downloadBoard(conn, positionals[0], version);
  process.stdout.write(r.document);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
} finally {
  await conn?.end();
}
