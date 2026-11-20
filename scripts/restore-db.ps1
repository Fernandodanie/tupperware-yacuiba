param([Parameter(Mandatory=$true)][string]$Backup)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path $Backup)) { throw 'Archivo de respaldo no encontrado' }
$confirmar = Read-Host 'ADVERTENCIA: se reemplazarán datos. Escribe RESTAURAR'
if ($confirmar -cne 'RESTAURAR') { throw 'Cancelado' }
$container = docker compose ps -q db
if (-not $container) { throw 'El contenedor db no está ejecutándose' }
$remote = '/tmp/tupperware-restore.dump'
docker cp $Backup "${container}:${remote}"
if ($LASTEXITCODE -ne 0) { throw 'Falló copia del respaldo' }
docker compose stop backend
try {
    docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --no-privileges --single-transaction /tmp/tupperware-restore.dump'
    if ($LASTEXITCODE -ne 0) { throw 'Falló pg_restore; revisar destino' }
    Write-Host 'Restauración completada; verificar datos.'
} finally {
    docker compose exec -T db rm -f $remote | Out-Null
    docker compose start backend | Out-Null
}
