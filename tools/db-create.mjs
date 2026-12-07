// Crea la base de datos (DB_NAME de .env) y aplica las migraciones de db/migraciones que falten
import { createSchema, dbConfig, dbError } from '@curso/db';

try {
  const config = dbConfig();
  const applied = await createSchema(config);
  console.log(applied.length ? `Aplicadas en «${config.database}»: ${applied.join(', ')}.` : `«${config.database}» ya está al día.`);
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
}
