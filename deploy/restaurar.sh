#!/usr/bin/env bash
# Restaura una copia, como root:
#   restaurar.sh <copia.sql.gz.age> <clave-privada-age> [base]
# Sin base, en curso_restauracion (para comprobar la copia sin tocar nada). Para sustituir la de producción, además
# --sustituir, con la API parada.
set -euo pipefail
[ $# -ge 2 ] || { echo "Uso: $0 <copia.sql.gz.age> <clave-privada> [base] [--sustituir]" >&2; exit 2; }
copia=$1; clave=$2; BD=${3:-curso_restauracion}
[[ $BD =~ ^[A-Za-z0-9_]+$ ]] || { echo "Nombre de base no válido." >&2; exit 2; }
if [ "$BD" = curso_electronica ] && [ "${4:-}" != --sustituir ]; then
  echo "Eso borra la base de producción. Si es lo que quieres, añade --sustituir." >&2; exit 2
fi
sql=$(mktemp); trap 'rm -f "$sql"' EXIT
# Se descifra entera antes de borrar nada
age -d -i "$clave" "$copia" | gunzip > "$sql"
mysql -e "DROP DATABASE IF EXISTS \`$BD\`; CREATE DATABASE \`$BD\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql --default-character-set=utf8mb4 "$BD" < "$sql"
mysql "$BD" -e "SELECT (SELECT COUNT(*) FROM users) AS cuentas, (SELECT COUNT(*) FROM board_versions) AS versiones_de_placas, (SELECT MAX(version) FROM schema_migrations) AS migracion;"
