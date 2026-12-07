// La API: buildApp(config) devuelve la aplicación de Fastify sin abrir ningún puerto (las pruebas usan inject).
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { createPool } from '@curso/db';
import { ApiError, errorHandler, notFoundHandler } from './errors.js';
import { createMailer } from './lib/mail.js';
import admin from './routes/admin.js';
import auth from './routes/auth.js';
import boards from './routes/boards.js';
import me from './routes/me.js';
import progress from './routes/progress.js';

export const PREFIX = '/api/v1';
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function buildApp(config, { db = createPool(config.db), mailer = createMailer(config) } = {}) {
  const app = Fastify({
    // El registro de peticiones no guarda la IP ni las cabeceras: solo método, ruta y respuesta
    logger: config.logger && { level: 'info', serializers: { req: r => ({ method: r.method, url: r.url }) } },
    trustProxy: config.trustProxy,
    bodyLimit: 64 * 1024,
    // Un campo que no está en el esquema es un error, no se quita en silencio
    ajv: { customOptions: { removeAdditional: false } },
  });
  app.decorate('config', config);
  app.decorate('db', db);
  app.decorate('mailer', mailer);
  if (!config.keepDb) app.addHook('onClose', () => db.end());

  // Solo JSON: text/plain es una petición «simple» que un formulario de otra web podría enviar
  app.removeContentTypeParser('text/plain');
  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler(notFoundHandler);

  await app.register(cookie);
  await app.register(cors, { origin: config.origins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  await app.register(rateLimit, { global: false });

  // Lo que cambia algo solo puede venir del sitio. Con la cookie SameSite=Lax, esto cierra el paso a CSRF.
  app.addHook('onRequest', async request => {
    if (!SAFE.has(request.method) && !config.origins.includes(request.headers.origin)) {
      throw new ApiError(403, 'origen_no_permitido', 'Esta petición solo se puede hacer desde el sitio del curso.');
    }
  });
  app.addHook('onSend', async (request, reply) => {
    reply.header('cache-control', 'no-store');
    reply.header('x-content-type-options', 'nosniff');
  });

  await app.register(async api => {
    api.get('/salud', async () => {
      await db.query('SELECT 1');
      return { ok: true };
    });
    await api.register(auth);
    await api.register(me);
    await api.register(progress);
    await api.register(boards);
    await api.register(admin);
  }, { prefix: PREFIX });

  return app;
}
