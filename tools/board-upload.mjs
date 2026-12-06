// Sube una placa a la base de datos como versión nueva:
//   node tools/board-upload.mjs <placa.json> --nota "qué cambia" [--por "nombre"]
// Valida el documento; si es igual que la última versión guardada, no sube nada. Credenciales en .env.
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { connect, dbError, uploadBoard } from './lib/db.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { nota: { type: 'string' }, por: { type: 'string' } } });
if (positionals.length !== 1) {
  console.error('Uso: node tools/board-upload.mjs <placa.json> --nota "qué cambia" [--por "nombre"]');
  process.exit(2);
}
let conn;
try {
  const text = fs.readFileSync(positionals[0], 'utf8');
  conn = await connect();
  const r = await uploadBoard(conn, text, { note: values.nota ?? null, by: values.por ?? null });
  console.log(r.unchanged ? `${r.slug}: igual que la versión ${r.version}, no se sube nada.` : `${r.slug}: guardada la versión ${r.version}.`);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
} finally {
  await conn?.end();
}
