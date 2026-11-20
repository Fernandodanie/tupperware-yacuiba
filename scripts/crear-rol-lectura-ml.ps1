$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
if (Test-Path '.env') {
  Get-Content '.env' | ForEach-Object { if ($_ -match '^(POSTGRES_DB|POSTGRES_USER)=(.+)$') { Set-Item "Env:$($Matches[1])" $Matches[2] } }
}
if (-not $env:POSTGRES_DB -or -not $env:POSTGRES_USER) { throw 'Configura POSTGRES_DB y POSTGRES_USER' }
$ptr = [IntPtr]::Zero
$pass = $null
$encoded = $null
$stdinSql = $null
try {
  if ($env:ML_READONLY_PASSWORD) {
    $pass = $env:ML_READONLY_PASSWORD
  } else {
    $secret = Read-Host -Prompt 'Contraseña del rol ML (mínimo 16 caracteres)' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $pass = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  }
  if ($pass.Length -lt 16) { throw 'ERROR: se requieren al menos 16 caracteres; rol intacto.' }
  # Base64 en stdin, nunca en argv ni en docker compose exec --env.
  $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($pass))
  $argsCompose = @('compose')
  if ($env:TW_PRODUCCION -eq '1') { $argsCompose += @('-f','docker-compose.yml','-f','docker-compose.prod.yml') }
  $argsCompose += @('exec','-T','db','psql','-X','-U',$env:POSTGRES_USER,'-d',$env:POSTGRES_DB,'-v','ON_ERROR_STOP=1','-v',"db_name=$($env:POSTGRES_DB)")
  $stdinSql = "\set ml_password_b64 $encoded`n" + (Get-Content 'scripts/crear-rol-lectura-ml.sql' -Raw -Encoding UTF8)
  $originalOutputEncoding = $OutputEncoding
  $OutputEncoding = [Text.UTF8Encoding]::new($false)
  try { $stdinSql | & docker @argsCompose }
  finally { $OutputEncoding = $originalOutputEncoding }
  if ($LASTEXITCODE -ne 0) { throw "No se pudo crear el rol (psql: $LASTEXITCODE). Revisa la contraseña y los permisos." }
} finally {
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  Remove-Variable pass,encoded,stdinSql -ErrorAction SilentlyContinue
  Remove-Item Env:ML_READONLY_PASSWORD -ErrorAction SilentlyContinue
}
Write-Host 'Rol ML configurado; revisa la columna contraseña configurada.'
