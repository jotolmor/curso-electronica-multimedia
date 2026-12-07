#!/usr/bin/env bash
# Copia diaria cifrada de la base (curso-copia.timer, usuario curso_copia). Cifra con age y la clave pública de
# /etc/curso/copia.pub: la privada no está en el servidor. CURSO_DESTINO (opcional): destino de rsync fuera del servidor.
set -euo pipefail
BD=${CURSO_BD:-curso_electronica}
DIR=${CURSO_COPIAS:-/var/backups/curso}
CLAVE=${CURSO_CLAVE:-/etc/curso/copia.pub}
DIAS=${CURSO_DIAS:-30}
umask 077
archivo="$DIR/$BD-$(date -u +%Y%m%d-%H%M%S).sql.gz.age"
trap 'rm -f "$archivo.parcial"' EXIT
mysqldump --single-transaction --no-tablespaces --default-character-set=utf8mb4 "$BD" | gzip | age -R "$CLAVE" > "$archivo.parcial"
mv "$archivo.parcial" "$archivo"
find "$DIR" -name '*.sql.gz.age' -mtime +"$((DIAS - 1))" -delete
if [ -n "${CURSO_DESTINO:-}" ]; then rsync -a --delete --include='*.sql.gz.age' --exclude='*' "$DIR/" "$CURSO_DESTINO"; fi
echo "Copia: $archivo"
