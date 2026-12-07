// Limpieza diaria: sesiones caducadas, enlaces usados o caducados y cuentas sin verificar de más de 7 días (con todo
// lo suyo). Devuelve cuántas filas ha borrado de cada tabla.
export async function cleanup(db) {
  const [s] = await db.execute('DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP()');
  const [t] = await db.execute('DELETE FROM email_tokens WHERE used_at IS NOT NULL OR expires_at <= UTC_TIMESTAMP()');
  const [u] = await db.execute('DELETE FROM users WHERE email_verified_at IS NULL AND created_at <= UTC_TIMESTAMP() - INTERVAL 7 DAY');
  return { sesiones: s.affectedRows, enlaces: t.affectedRows, cuentasSinVerificar: u.affectedRows };
}
