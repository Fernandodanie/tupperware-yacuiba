param([string]$Datos='importaciones/excel-20261117/demo-sanitizado.json',[switch]$Importar)
$ErrorActionPreference='Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
if (-not (Test-Path $Datos -PathType Leaf)) { throw 'No existe el archivo de demostración' }
$ruta=(Resolve-Path $Datos).Path
if (-not $Importar) {
  node backend/scripts/importar-demo-excel.js $ruta --simular --confirmar-datos-ficticios
} else {
  if ($env:PERMITIR_DATOS_DEMO -ne 'SI' -or $env:CONFIRMAR_DATOS_DEMO -ne 'DATOS_FICTICIOS') {
    throw 'Importación bloqueada: faltan confirmaciones y base *_demo separada'
  }
  docker compose cp $ruta backend:/tmp/tw-demo-datos.json
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el archivo' }
  docker compose exec -T -e NODE_ENV=development -e PERMITIR_DATOS_DEMO=SI -e CONFIRMAR_DATOS_DEMO=DATOS_FICTICIOS backend node scripts/importar-demo-excel.js /tmp/tw-demo-datos.json --importar --confirmar-datos-ficticios
}
if ($LASTEXITCODE -ne 0) { throw "La operación terminó con código $LASTEXITCODE" }
