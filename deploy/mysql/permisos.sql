-- Permisos de la API (y de tools/limpieza.mjs, tools/admin.mjs y tools/board-upload.mjs): solo datos, sin esquema.
-- Se aplican después de las migraciones, como root; se puede repetir. Una tabla nueva se añade aquí.
GRANT SELECT, INSERT, UPDATE, DELETE ON curso_electronica.users TO 'curso_api'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON curso_electronica.sessions TO 'curso_api'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON curso_electronica.email_tokens TO 'curso_api'@'localhost';
GRANT SELECT, INSERT, UPDATE ON curso_electronica.lesson_progress TO 'curso_api'@'localhost';
GRANT SELECT, INSERT, DELETE ON curso_electronica.fault_attempts TO 'curso_api'@'localhost';
GRANT SELECT, INSERT, UPDATE ON curso_electronica.boards TO 'curso_api'@'localhost';
GRANT SELECT, INSERT ON curso_electronica.board_versions TO 'curso_api'@'localhost';
GRANT SELECT ON curso_electronica.lessons TO 'curso_api'@'localhost';
GRANT SELECT ON curso_electronica.plans TO 'curso_api'@'localhost';
