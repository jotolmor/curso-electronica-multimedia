// Correo de texto, en el idioma de la cuenta. Transportes: brevo (producción), archivo (apps/api/buzon, en local)
// y memoria (pruebas).
import fs from 'node:fs';
import path from 'node:path';
import { ApiError } from '../errors.js';

const BUZON = path.resolve(import.meta.dirname, '../../buzon');

const TEXTS = {
  verificar: {
    es: (link) => ['Confirma tu correo', `Hola:

Para terminar de crear tu cuenta en el Curso de Electrónica Multimedia, abre este enlace en los próximos 7 días:

${link}

Si no has sido tú, no hagas nada: la cuenta se borrará sola.`],
    en: (link) => ['Confirm your email', `Hello,

To finish creating your account on the Multimedia Electronics Course, open this link within the next 7 days:

${link}

If this wasn't you, do nothing: the account will be deleted automatically.`],
  },
  yaExiste: {
    es: (link) => ['Ya tienes una cuenta', `Hola:

Alguien (seguramente tú) ha intentado crear una cuenta en el Curso de Electrónica Multimedia con este correo, pero ya tienes una.

Si no recuerdas la contraseña, puedes cambiarla aquí:

${link}

Si no has sido tú, no hagas nada.`],
    en: (link) => ['You already have an account', `Hello,

Someone (probably you) tried to create an account on the Multimedia Electronics Course with this email, but you already have one.

If you don't remember your password, you can change it here:

${link}

If this wasn't you, do nothing.`],
  },
  contrasena: {
    es: (link) => ['Cambia tu contraseña', `Hola:

Para elegir una contraseña nueva, abre este enlace en la próxima hora:

${link}

Si no lo has pedido tú, no hagas nada: tu contraseña no cambia.`],
    en: (link) => ['Change your password', `Hello,

To choose a new password, open this link within the next hour:

${link}

If you didn't ask for this, do nothing: your password stays the same.`],
  },
};

/* Enlace del sitio que abre la sección Cuenta con una acción. El token va tras #, que el navegador no envía al servidor. */
export const siteLink = (config, lang, action, token) => `${config.siteUrl}${lang === 'en' ? '/en/' : '/'}#cuenta/${action}/${token}`;

export function createMailer(config) {
  const { transport, brevoKey, from, fromName } = config.mail;
  const outbox = [];
  async function deliver(message) {
    if (transport === 'memoria') return void outbox.push(message);
    if (transport === 'archivo') {
      fs.mkdirSync(BUZON, { recursive: true });
      const name = `${new Date().toISOString().replace(/[:.]/g, '-')}-${message.kind}.txt`;
      return void fs.writeFileSync(path.join(BUZON, name), `Para: ${message.to}\nAsunto: ${message.subject}\n\n${message.text}\n`);
    }
    if (transport !== 'brevo' || !brevoKey) throw new Error('Correo sin configurar (MAIL y BREVO_API_KEY)');
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': brevoKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: from, name: fromName }, to: [{ email: message.to }], subject: message.subject, textContent: message.text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Brevo respondió ${res.status}`);
  }
  return {
    outbox,
    /* kind: verificar, yaExiste o contrasena */
    async send(kind, to, lang, link) {
      const [subject, text] = TEXTS[kind][lang === 'en' ? 'en' : 'es'](link);
      try {
        await deliver({ kind, to, lang, subject, text, link });
      } catch (e) {
        throw Object.assign(new ApiError(503, 'correo_no_enviado', 'No se ha podido enviar el correo. Prueba de nuevo más tarde.'), { cause: e });
      }
    },
  };
}
