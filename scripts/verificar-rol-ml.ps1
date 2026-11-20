$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (Test-Path '.env') {
  Get-Content '.env' | ForEach-Object {
    if ($_ -match '^(POSTGRES_DB|POSTGRES_USER)=(.+)$') {
      Set-Item "Env:$($Matches[1])" $Matches[2]
    }
  }
}
if (-not $env:POSTGRES_DB -or -not $env:POSTGRES_USER) { throw 'Configura POSTGRES_DB y POSTGRES_USER' }
$argsCompose = @('compose')
if ($env:TW_PRODUCCION -eq '1') { $argsCompose += @('-f','docker-compose.yml','-f','docker-compose.prod.yml') }
$argsCompose += @('exec','-T','db','psql','-U',$env:POSTGRES_USER,'-d',$env:POSTGRES_DB,'-v','ON_ERROR_STOP=1')
Get-Content 'scripts/verificar-rol-ml.sql' -Raw -Encoding UTF8 | & docker @argsCompose
if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación de permisos del rol ml_lectura' }
