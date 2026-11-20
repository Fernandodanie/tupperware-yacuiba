# Ejecutar desde la raíz del proyecto. El prompt de clave no muestra caracteres.
$ErrorActionPreference = 'Stop'
$arguments = @('compose', 'exec')
if ($env:ADMIN_PHONE) { $arguments += @('-e', 'ADMIN_PHONE') }
if ($env:ADMIN_PASSWORD) { $arguments += @('-e', 'ADMIN_PASSWORD') }
$arguments += @('backend', 'node', 'scripts/crear-admin.js')
& docker @arguments
if ($LASTEXITCODE -ne 0) { throw 'No fue posible crear o restablecer el administrador' }
