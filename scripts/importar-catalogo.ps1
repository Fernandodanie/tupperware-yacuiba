param([Parameter(Mandatory=$true)][string]$Archivo, [switch]$Simular, [string]$AdminId)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
if (!(Test-Path $Archivo -PathType Leaf)) { throw 'CSV inexistente' }
$ruta = (Resolve-Path $Archivo).Path
$dir = Split-Path $ruta -Parent
$nombre = Split-Path $ruta -Leaf
docker compose -f docker-compose.yml exec -T backend mkdir -p /tmp/tw-catalogo
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear carpeta de importación' }
docker compose -f docker-compose.yml cp $ruta "backend:/tmp/tw-catalogo/$nombre"
if ($LASTEXITCODE -ne 0) { throw 'No se pudo copiar el CSV' }
if (Test-Path (Join-Path $dir 'fotos') -PathType Container) {
  docker compose -f docker-compose.yml cp (Join-Path $dir 'fotos') 'backend:/tmp/tw-catalogo/'
  if ($LASTEXITCODE -ne 0) { throw 'No se pudieron copiar las fotos' }
}
$opc = @()
if ($Simular) { $opc += '--simular' }
if ($AdminId) { $opc += @('--admin-id', $AdminId) }
docker compose -f docker-compose.yml exec -T backend node scripts/importar-catalogo.js "/tmp/tw-catalogo/$nombre" @opc
if ($LASTEXITCODE -ne 0) { throw "Falló la importación ($LASTEXITCODE)" }
