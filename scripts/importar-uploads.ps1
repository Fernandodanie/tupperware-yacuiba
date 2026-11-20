param([string]$Origen = 'uploads')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path $Origen -PathType Container)) { throw 'No se encontró la carpeta de imágenes' }
$container = docker compose ps -q backend
if (-not $container) { throw 'El backend no está ejecutándose' }
# docker cp funciona con binarios en Windows. Usar solo sobre volumen nuevo:
# si ya hay archivos, es preferible el script Bash que no sobrescribe.
Write-Warning 'docker cp puede sobrescribir archivos existentes. Usa este comando solo en el primer llenado del volumen.'
$confirmar = Read-Host '¿Volumen nuevo y vacío? Escribe COPIAR'
if ($confirmar -cne 'COPIAR') { throw 'Cancelado' }
docker cp "${Origen}/." "${container}:/app/uploads/"
if ($LASTEXITCODE -ne 0) { throw 'Error al copiar imágenes' }
docker compose exec -T -u root backend chown -R node:node /app/uploads
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron ajustar permisos' }
Write-Host 'Imágenes copiadas. Los originales no se modificaron.'
