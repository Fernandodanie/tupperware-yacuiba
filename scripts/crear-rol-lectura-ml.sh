#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${ML_READONLY_PASSWORD:-}" ]]; then
  if [[ ! -t 0 ]]; then echo 'ERROR: falta ML_READONLY_PASSWORD y no hay terminal para solicitarla; rol intacto.' >&2; exit 3; fi
  read -rs -p 'Contraseña exclusiva del rol ML de lectura: ' ML_READONLY_PASSWORD; echo
fi
[[ ${#ML_READONLY_PASSWORD} -ge 16 ]] || { echo 'ERROR: se requieren al menos 16 caracteres; rol intacto.' >&2; exit 3; }
# Bash printf es builtin. base64 recibe el secreto por stdin; no se imprime ni aparece en argv.
encoded="$(printf %s "$ML_READONLY_PASSWORD" | base64 | tr -d '\r\n')"
unset ML_READONLY_PASSWORD
[[ -n "$encoded" ]] || { echo 'ERROR: contraseña vacía' >&2; exit 3; }
if [[ -f .env ]]; then
  set -a
  source <(grep -E '^(POSTGRES_DB|POSTGRES_USER)=' .env | sed 's/\r$//')
  set +a
fi
: "${POSTGRES_DB:?Configura POSTGRES_DB}" "${POSTGRES_USER:?Configura POSTGRES_USER}"
compose=(docker compose)
if [[ ${TW_PRODUCCION:-0} == 1 ]]; then compose=(docker compose -f docker-compose.yml -f docker-compose.prod.yml); fi
# psql -X ignora .psqlrc. Se enviará el valor codificado y el SQL por stdin.
# No se usa docker compose exec --env ni -v ml_password=..., para evitar fuga en ps.
{
  printf '\set ml_password_b64 %s\n' "$encoded"
  cat scripts/crear-rol-lectura-ml.sql
} | "${compose[@]}" exec -T db psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  -v ON_ERROR_STOP=1 -v "db_name=$POSTGRES_DB"
unset encoded
echo 'Rol ML configurado. Verifica la columna contraseña configurada y los permisos.'
