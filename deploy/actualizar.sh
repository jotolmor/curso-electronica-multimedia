#!/usr/bin/env bash
# Publica en el servidor una versión (etiqueta, rama o commit), como root: actualizar.sh [versión]  (sin ella, origin/main).
# Para volver atrás, la versión anterior (ver deploy/README.md si hubo migraciones).
set -euo pipefail
{
  APP=/srv/curso/app
  cd "$APP"
  como() { runuser -u curso -- env HOME=/home/curso "$@"; }
  echo "Versión actual: $(como git rev-parse --short HEAD)"
  systemctl start curso-copia.service
  como git fetch --tags --prune origin
  como git checkout --detach "${1:-origin/main}"
  como npm ci --omit=dev
  # La contraseña de las migraciones solo está en el entorno de estas dos órdenes
  (set -a; . /etc/curso/migraciones.env; set +a; como npm run db:crear; como npm run db:lecciones)
  mysql < deploy/mysql/permisos.sql
  como pm2 startOrReload deploy/ecosystem.config.cjs --update-env
  como pm2 save
  for _ in $(seq 20); do
    sleep 1
    if curl -fsS http://127.0.0.1:3000/api/v1/salud; then echo; echo "En marcha."; exit 0; fi
  done
  echo "La API no responde: mira «pm2 logs curso-api» (como curso)." >&2
  exit 1
}
