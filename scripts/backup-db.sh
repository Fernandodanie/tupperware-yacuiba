#!/usr/bin/env bash
# Respaldo PostgreSQL binario, sin pasar credenciales ni datos a la consola.
set -euo pipefail
cd "$(dirname "$0")/.."
# TW_PRODUCCION=1 evita cargar docker-compose.override.yml del desarrollo.
COMPOSE=(docker compose)
if [[ "${TW_PRODUCCION:-0}" == "1" ]]; then
  COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
fi
mkdir -p backups
chmod 700 backups
file="backups/tupperware-$(date -u +%Y%m%dT%H%M%SZ).dump"
tmp="${file}.part"
trap 'rm -f "$tmp"' EXIT
umask 077
"${COMPOSE[@]}" exec -T db sh -c 'exec pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges' > "$tmp"
[ -s "$tmp" ] || { echo "Respaldo vacío o fallido" >&2; exit 1; }
mv "$tmp" "$file"
echo "Respaldo guardado: $file (archivo privado; NO versionarlo)."
