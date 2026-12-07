// Configuración de la API, de .env (que git ignora) o del entorno. Ver apps/api/README.md.
import { dbConfig, loadEnv } from '@curso/db';

// Versión de la política de privacidad que se acepta al registrarse. Cambia cuando cambie el texto.
export const PRIVACY_VERSION = '2026-12-07';

const list = s => s.split(',').map(x => x.trim()).filter(Boolean);

/* Dirección https de un nombre de Internet: ni local, ni de red privada, ni una IP */
function publicHttps(address) {
  let url;
  try { url = new URL(address); } catch { return false; }
  const host = url.hostname.replace(/\.$/, '');
  return url.protocol === 'https:' && host.includes('.') && !/^[\d.]+$|^\[|\.(localhost|local|test|internal)$/.test(host);
}

/* En producción no se arranca con una configuración a medias o de desarrollo */
function checkProduction(config, e) {
  const wrong = [];
  if (!publicHttps(e.API_URL_SITIO)) wrong.push('API_URL_SITIO es obligatorio y tiene que ser una dirección https:// pública');
  if (config.mail.transport !== 'brevo') wrong.push('MAIL tiene que ser brevo');
  else if (!config.mail.brevoKey) wrong.push('falta BREVO_API_KEY');
  if (!config.secureCookie) wrong.push('la cookie tiene que ser segura (API_COOKIE_SEGURA no puede ser 0)');
  if (!(config.trustProxy > 0)) wrong.push('falta API_PROXY (número de proxies de confianza)');
  if (wrong.length) throw new Error('Configuración de producción: ' + wrong.join('; '));
}

export function apiConfig(overrides = {}) {
  const e = loadEnv();
  const production = e.NODE_ENV === 'production';
  if (production && (!e.API_ORIGENES || list(e.API_ORIGENES).some(o => !o.startsWith('https://')))) {
    throw new Error('En producción, API_ORIGENES es obligatorio y solo admite orígenes https://');
  }
  const config = {
    port: Number(e.API_PUERTO || 3000),
    host: e.API_HOST || '127.0.0.1',
    // Orígenes desde los que el navegador puede usar la API (el sitio). Con ellos se comprueba Origin y se responde a CORS.
    origins: list(e.API_ORIGENES || 'http://localhost:5173,http://127.0.0.1:5173'),
    // Dirección del sitio, para los enlaces de los correos
    siteUrl: (e.API_URL_SITIO || 'http://localhost:5173').replace(/\/$/, ''),
    // Cookie solo por HTTPS; en local, por HTTP
    secureCookie: e.API_COOKIE_SEGURA ? e.API_COOKIE_SEGURA === '1' : production,
    // Detrás de Nginx: número de proxies de confianza (1). La IP del cliente sale de X-Forwarded-For, que Nginx
    // tiene que escribir entero (proxy_set_header X-Forwarded-For $remote_addr), no añadir al que mande el cliente.
    trustProxy: e.API_PROXY ? Number(e.API_PROXY) : false,
    mail: {
      transport: e.MAIL || (production ? 'brevo' : 'archivo'),
      brevoKey: e.BREVO_API_KEY || '',
      from: e.MAIL_REMITENTE || 'no-responder@cursoelectronicamultimedia.com',
      fromName: e.MAIL_NOMBRE || 'Curso de Electrónica Multimedia',
    },
    db: dbConfig(),
    logger: e.API_LOG !== '0',
    ...overrides,
  };
  if (production) checkProduction(config, e);
  return config;
}
