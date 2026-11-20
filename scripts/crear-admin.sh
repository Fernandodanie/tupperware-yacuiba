#!/usr/bin/env sh
set -eu
# Uso: ADMIN_PHONE=... [ADMIN_PASSWORD=...] ./scripts/crear-admin.sh
# El prompt se muestra dentro del contenedor; no se pasa ninguna clave como argumento.
if [ -n "${ADMIN_PHONE:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  docker compose exec -e ADMIN_PHONE -e ADMIN_PASSWORD backend node scripts/crear-admin.js
elif [ -n "${ADMIN_PHONE:-}" ]; then
  docker compose exec -e ADMIN_PHONE backend node scripts/crear-admin.js
else
  docker compose exec backend node scripts/crear-admin.js
fi
