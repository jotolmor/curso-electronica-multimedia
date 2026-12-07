// Arranca la API: «npm start -w apps/api» (en producción, con PM2 detrás de Nginx)
import { buildApp } from './app.js';
import { apiConfig } from './config.js';

const config = apiConfig();
const app = await buildApp(config);
try {
  await app.listen({ port: config.port, host: config.host });
} catch (e) {
  app.log.error(e);
  process.exit(1);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close().then(() => process.exit(0)));
