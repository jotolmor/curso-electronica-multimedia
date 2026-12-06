// Crea la base de datos (DB_NAME de .env) y las tablas de db/schema.sql que falten
import { createSchema, dbConfig, dbError } from './lib/db.mjs';

try {
  const config = dbConfig();
  await createSchema(config);
  console.log(`Tablas listas en «${config.database}».`);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
}
