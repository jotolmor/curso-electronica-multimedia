// Limpieza de la base de la API (ver apps/api/src/lib/cleanup.js). En producción, una vez al día.
import { connect, dbError } from '@curso/db';
import { cleanup } from '../apps/api/src/lib/cleanup.js';

let conn;
try {
  conn = await connect();
  const n = await cleanup(conn);
  console.log(`Borradas: ${n.sesiones} sesiones, ${n.enlaces} enlaces y ${n.cuentasSinVerificar} cuentas sin verificar.`);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
} finally {
  await conn?.end();
}
