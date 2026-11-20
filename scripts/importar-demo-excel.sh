#!/usr/bin/env bash
set -euo pipefail
# Ejemplo SEGURO: ./scripts/importar-demo-excel.sh importaciones/excel-20261117/demo-sanitizado.json --simular
cd "$(dirname "$0")/.."
DATOS="${1:-importaciones/excel-20261117/demo-sanitizado.json}"
MODO="${2:---simular}"
if [ ! -f "$DATOS" ]; then echo 'No existe el archivo de demostración' >&2; exit 2; fi
if [ "$MODO" = '--simular' ]; then
  node backend/scripts/importar-demo-excel.js "$DATOS" --simular --confirmar-datos-ficticios
elif [ "$MODO" = '--importar' ]; then
  if [ "${PERMITIR_DATOS_DEMO:-}" != 'SI' ] || [ "${CONFIRMAR_DATOS_DEMO:-}" != 'DATOS_FICTICIOS' ]; then
    echo 'Faltan confirmaciones. Importar solo en base *_demo separada y jamás en producción.' >&2; exit 2
  fi
  docker compose cp "$DATOS" backend:/tmp/tw-demo-datos.json
  docker compose exec -T -e NODE_ENV=development -e PERMITIR_DATOS_DEMO=SI -e CONFIRMAR_DATOS_DEMO=DATOS_FICTICIOS backend \
    node scripts/importar-demo-excel.js /tmp/tw-demo-datos.json --importar --confirmar-datos-ficticios
else echo 'Modo no reconocido: usa --simular o --importar' >&2; exit 2
fi
