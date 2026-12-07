// Contraseñas (Argon2id de node:crypto, formato PHC) y tokens aleatorios (se guarda solo su SHA-256)
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const argon2 = promisify(crypto.argon2);
// Mínimos de OWASP para Argon2id: 19 MiB, 2 pasadas, 1 hilo
const PARAMS = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 };
const b64 = buf => buf.toString('base64').replace(/=+$/, '');

export async function hashPassword(password) {
  const nonce = crypto.randomBytes(16);
  const tag = await argon2('argon2id', { message: password, nonce, ...PARAMS });
  return `$argon2id$v=19$m=${PARAMS.memory},t=${PARAMS.passes},p=${PARAMS.parallelism}$${b64(nonce)}$${b64(tag)}`;
}

export async function verifyPassword(password, phc) {
  const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([\w+/]+)\$([\w+/]+)$/.exec(phc ?? '');
  if (!m) return false;
  const expected = Buffer.from(m[5], 'base64');
  const tag = await argon2('argon2id', {
    message: password, nonce: Buffer.from(m[4], 'base64'),
    memory: Number(m[1]), passes: Number(m[2]), parallelism: Number(m[3]), tagLength: expected.length,
  });
  return crypto.timingSafeEqual(tag, expected);
}

// Para que entrar con un correo que no existe tarde lo mismo que con uno que existe
let dummy;
export async function burnTime(password) {
  dummy ??= await hashPassword('contraseña de relleno');
  await verifyPassword(password, dummy);
}

export const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');

export function newToken() {
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, hash: sha256(token) };
}
