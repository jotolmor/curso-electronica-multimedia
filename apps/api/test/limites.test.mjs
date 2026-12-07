// Límite de peticiones por IP y limpieza diaria
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup } from '../src/lib/cleanup.js';
import { client, setup } from './ayuda.mjs';

const ctx = await setup('limites', { limits: { register: 2 } });
const skip = ctx.skip ?? false;
after(() => ctx.close?.());

test('registro: límite de peticiones por IP', { skip }, async () => {
  const c = client(ctx.app);
  const reg = n => c.post('/auth/register', { email: `ip${n}@prueba.es`, password: 'contraseña segura', idioma: 'es', edad: true });
  assert.equal((await reg(1)).status, 202);
  assert.equal((await reg(2)).status, 202);
  const r = await reg(3);
  assert.equal(r.status, 429);
  assert.equal(r.json.error.codigo, 'demasiadas_peticiones');
});

test('limpieza: sesiones y enlaces caducados, y cuentas sin verificar de más de 7 días', { skip }, async () => {
  // ip1 e ip2 se registraron en la prueba anterior, sin verificar. ip1 pasa a ser de hace 8 días.
  await ctx.db.query("UPDATE users SET created_at = UTC_TIMESTAMP() - INTERVAL 8 DAY WHERE email = 'ip1@prueba.es'");
  const [[ip2]] = await ctx.db.query("SELECT id FROM users WHERE email = 'ip2@prueba.es'");
  await ctx.db.query(`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES
    (?, REPEAT('a', 64), UTC_TIMESTAMP() - INTERVAL 1 SECOND), (?, REPEAT('b', 64), UTC_TIMESTAMP() + INTERVAL 1 DAY)`, [ip2.id, ip2.id]);
  await ctx.db.query("UPDATE email_tokens SET used_at = UTC_TIMESTAMP() WHERE user_id = ?", [ip2.id]);
  assert.deepEqual(await cleanup(ctx.db), { sesiones: 1, enlaces: 1, cuentasSinVerificar: 1 });
  const [users] = await ctx.db.query('SELECT email FROM users');
  assert.deepEqual(users.map(u => u.email), ['ip2@prueba.es'], 'ip2 aún tiene tiempo');
  const [[{ n }]] = await ctx.db.query('SELECT COUNT(*) AS n FROM email_tokens');
  assert.equal(n, 0, 'el enlace de ip1 se fue con su cuenta');
});
