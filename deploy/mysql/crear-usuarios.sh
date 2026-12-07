#!/usr/bin/env bash
# Una sola vez, como root: crea la base, los tres usuarios de MySQL y los archivos con sus contraseñas.
#   curso_migraciones  esquema de la base (solo root lee su contraseña)
#   curso_api          datos (deploy/mysql/permisos.sql, tras las migraciones)
#   curso_copia        lectura, sin contraseña: solo el usuario del sistema del mismo nombre
set -euo pipefail
APP=/srv/curso/app
[ "$(id -u)" = 0 ] || { echo "Ejecútalo como root." >&2; exit 1; }
[ ! -e "$APP/.env" ] && [ ! -e /etc/curso/migraciones.env ] || { echo "Ya hay $APP/.env o /etc/curso/migraciones.env: no se toca nada." >&2; exit 1; }
id curso_copia >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin curso_copia
api=$(openssl rand -hex 24)
mig=$(openssl rand -hex 24)
mysql -e "INSTALL PLUGIN auth_socket SONAME 'auth_socket.so'" 2>/dev/null || true # puede estar ya
mysql <<SQL
CREATE DATABASE IF NOT EXISTS curso_electronica CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'curso_migraciones'@'localhost' IDENTIFIED BY '$mig';
CREATE USER 'curso_api'@'localhost' IDENTIFIED BY '$api';
CREATE USER 'curso_copia'@'localhost' IDENTIFIED WITH auth_socket;
GRANT ALL PRIVILEGES ON curso_electronica.* TO 'curso_migraciones'@'localhost';
GRANT SELECT, SHOW VIEW, TRIGGER ON curso_electronica.* TO 'curso_copia'@'localhost';
SQL
install -d -m 700 /etc/curso
umask 077
printf 'DB_USER=curso_migraciones\nDB_PASSWORD=%s\n' "$mig" > /etc/curso/migraciones.env
sed "s/^DB_PASSWORD=.*/DB_PASSWORD=$api/" "$APP/deploy/env.ejemplo" > "$APP/.env"
chown curso:curso "$APP/.env"
echo "Hecho. Falta poner BREVO_API_KEY en $APP/.env."
