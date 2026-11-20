# PowerShell 5.1+: usa docker cp para evitar corrupción del dump binario por redirección.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$composeArgs = @()
if ($env:TW_PRODUCCION -eq '1') { $composeArgs = @('-f','docker-compose.yml','-f','docker-compose.prod.yml') }
New-Item -ItemType Directory -Path 'backups' -Force | Out-Null
$container = (docker compose @composeArgs ps -q db)
if (-not $container) { throw 'El contenedor db no está ejecutándose' }
$remote = '/tmp/tupperware-backup.dump'
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
$dest = Join-Path 'backups' "tupperware-$stamp.dump"
docker compose @composeArgs exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner --no-privileges --file=/tmp/tupperware-backup.dump'
if ($LASTEXITCODE -ne 0) { throw 'Falló pg_dump' }
try {
    docker cp "${container}:${remote}" $dest
    if ($LASTEXITCODE -ne 0) { throw 'Falló docker cp' }
    if ((Get-Item $dest).Length -eq 0) { throw 'Respaldo vacío' }
    Write-Host "Respaldo privado en $dest"
} finally {
    docker compose @composeArgs exec -T db rm -f $remote | Out-Null
}
