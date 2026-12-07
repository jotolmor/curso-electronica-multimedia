// Da (solo a una cuenta con el correo confirmado) o quita el rol de administrador (panel de placas, apps/web/admin/):
//   node tools/admin.mjs <correo> [--quitar]
// Credenciales de la base en .env.
import { parseArgs } from 'node:util';
import { connect, dbError } from '@curso/db';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { quitar: { type: 'boolean' } } });
if (positionals.length !== 1) {
  console.error('Uso: node tools/admin.mjs <correo> [--quitar]');
  process.exit(2);
}
let conn;
try {
  conn = await connect();
  const role = values.quitar ? 'alumno' : 'administrador';
  const email = positionals[0].trim().toLowerCase();
  // Sin confirmar, la cuenta puede haberla registrado cualquiera con ese correo
  const verified = values.quitar ? '' : ' AND email_verified_at IS NOT NULL';
  const [r] = await conn.execute('UPDATE users SET role = ? WHERE email = ?' + verified, [role, email]);
  if (!r.affectedRows) {
    const [[exists]] = await conn.execute('SELECT 1 FROM users WHERE email = ?', [email]);
    console.error(exists ? 'Esa cuenta aún no ha confirmado su correo.' : 'No hay ninguna cuenta con ese correo.');
    process.exitCode = 1;
  } else console.log(values.quitar ? 'Ya no es administrador.' : 'Ahora es administrador. Las sesiones abiertas lo son desde ya.');
} catch (e) {
  console.error(dbError(e));
  process.exitCode = 1;
} finally {
  await conn?.end();
}
