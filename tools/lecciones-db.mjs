// Pone la tabla lessons igual que las lecciones de apps/web/src/lessons (se ejecuta al desplegar)
import { connect, dbError, syncLessons } from '@curso/db';

let conn;
try {
  conn = await connect();
  console.log(`${(await syncLessons(conn)).length} lecciones al día.`);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
} finally {
  await conn?.end();
}
