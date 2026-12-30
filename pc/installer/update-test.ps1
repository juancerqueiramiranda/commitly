# Instala uma versão antiga, atualiza por cima e confere se o login guardado e o início
# automático continuam lá. Depois desinstala e confere se o login foi apagado.
param([Parameter(Mandatory)][string]$Old, [Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = "Stop"

$dir = Join-Path $env:LOCALAPPDATA "Commitly"
$exe = Join-Path $dir "commitly.exe"
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
function Test-Login { (cmdkey /list:github.Commitly | Out-String) -match "teste" }

Start-Process $Old -ArgumentList "/S" -Wait
$before = (Get-Item $exe).VersionInfo.ProductVersion
cmdkey /generic:github.Commitly /user:teste /pass:invalida | Out-Null
Set-ItemProperty $run -Name Commitly -Value $exe
if (-not (Test-Login)) { throw "O login de teste não foi guardado" }

Start-Process $Setup -ArgumentList "/S" -Wait
Start-Sleep 2
Get-Process commitly -ErrorAction SilentlyContinue | Stop-Process -Force
$after = (Get-Item $exe).VersionInfo.ProductVersion
Write-Host "versão: $before para $after"
if ($after -eq $before) { throw "A versão não mudou" }
if (-not (Test-Login)) { throw "O login se perdeu na atualização" }
Write-Host "ok: o login continua depois de atualizar"
if (-not (Get-ItemProperty $run -Name Commitly -ErrorAction SilentlyContinue)) { throw "O início automático se perdeu na atualização" }
Write-Host "ok: o início automático continua depois de atualizar"

Start-Process (Join-Path $dir "uninstall.exe") -ArgumentList "/S" -Wait
for ($i = 0; $i -lt 50 -and (Test-Path $exe); $i++) { Start-Sleep -Milliseconds 200 }
Start-Sleep 2
if (Test-Login) { throw "O login continuou guardado depois de desinstalar" }
Write-Host "ok: desinstalar de verdade apaga o login"
