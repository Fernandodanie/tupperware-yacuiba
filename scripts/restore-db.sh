#!/usr/bin/env bash
# Restauración destructiva: requiere confirmación y detener aplicaciones previamente.
set -euo pipefail
cd "$(dirname "$0")/.."
# TW_PRODUCCION=1 evita cargar docker-compose.override.yml del desarrollo.
COMPOSE=(docker compose)
if [[ "${TW_PRODUCCION:-0}" == "1" ]]; then
  COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
fi
if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then echo 'Uso: scripts/restore-db.sh backups/archivo.dump' >&2; exit 2; fi
read -r -p 'Se reemplazarán los datos del PostgreSQL de destino. Escribe RESTAURAR: ' respuesta
[ "$respuesta" = RESTAURAR ] || { echo 'Cancelado'; exit 1; }
"${COMPOSE[@]}" stop backend
trap '"${COMPOSE[@]}" start backend >/dev/null' EXIT
"${COMPOSE[@]}" exec -T db sh -c 'exec pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges --single-transaction' < "$1"
echo 'Restauración finalizada. Revisar conteos y relaciones.'
