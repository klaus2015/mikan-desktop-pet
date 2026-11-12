# Mikan launcher.
# ELECTRON_RUN_AS_NODE must be cleared: if the environment sets it, electron.exe
# degrades into a plain Node process and the app never opens a window.
$ErrorActionPreference = "Stop"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$exe = Join-Path $here "node_modules\electron\dist\electron.exe"

if (-not (Test-Path $exe)) {
  Write-Host "Electron is not installed. Run:  npm install" -ForegroundColor Yellow
  exit 1
}

Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:ELECTRON_DISABLE_SECURITY_WARNINGS = "1"

& $exe $here @args
