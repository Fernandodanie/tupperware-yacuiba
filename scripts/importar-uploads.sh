#!/usr/bin/env bash
# Copia, sin sobrescribir, las imágenes del sistema original al volumen Docker.
set -euo pipefail
cd "$(dirname "$0")/.."
origen="${1:-uploads}"
[ -d "$origen" ] || { echo "No existe la carpeta de imágenes indicada" >&2; exit 2; }
# --skip-old-files evita pisar imágenes del volumen ya persistente.
tar -C "$origen" -cf - . | docker compose exec -T backend tar -C /app/uploads --skip-old-files -xf -
echo 'Copia de imágenes terminada; los originales permanecen intactos.'
