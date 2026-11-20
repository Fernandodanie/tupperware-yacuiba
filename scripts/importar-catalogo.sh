#!/usr/bin/env bash
set -euo pipefail
# USO: ./scripts/importar-catalogo.sh /carpeta-dedicada/catalogo.csv --simular
cd "$(dirname "$0")/.."
CSV="${1:?Indica la ruta al CSV}"; shift
ID="${CATALOGO_ADMIN_ID:-}"
if [ ! -f "$CSV" ]; then echo 'Archivo CSV no encontrado' >&2; exit 2; fi
DIR="$(cd "$(dirname "$CSV")" && pwd)"
NAME="$(basename "$CSV")"
# Usar una carpeta dedicada, que solo contenga el CSV y fotos autorizadas.
docker compose -f docker-compose.yml exec -T backend mkdir -p /tmp/tw-catalogo
# Se copia solo CSV y la carpeta fotos, si está presente.
docker compose -f docker-compose.yml cp "$DIR/$NAME" "backend:/tmp/tw-catalogo/$NAME"
if [ -d "$DIR/fotos" ]; then docker compose -f docker-compose.yml cp "$DIR/fotos" "backend:/tmp/tw-catalogo/"; fi
if [ -n "$ID" ]; then docker compose -f docker-compose.yml exec -T -e CATALOGO_ADMIN_ID="$ID" backend node scripts/importar-catalogo.js "/tmp/tw-catalogo/$NAME" "$@"
else docker compose -f docker-compose.yml exec -T backend node scripts/importar-catalogo.js "/tmp/tw-catalogo/$NAME" "$@"; fi
