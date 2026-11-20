#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -f .env ]]; then
  set -a
  source <(grep -E '^(POSTGRES_DB|POSTGRES_USER)=' .env | sed 's/\r$//')
  set +a
fi
: "${POSTGRES_DB:?Configura POSTGRES_DB}" "${POSTGRES_USER:?Configura POSTGRES_USER}"
compose=(docker compose)
if [[ ${TW_PRODUCCION:-0} == 1 ]]; then compose=(docker compose -f docker-compose.yml -f docker-compose.prod.yml); fi
"${compose[@]}" exec -T db psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 < scripts/verificar-rol-ml.sql
