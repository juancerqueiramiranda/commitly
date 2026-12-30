# Monta o instalador com o Duck, a partir do commitly.exe já compilado.
# A versão vem do tauri.conf.json, para não existir em dois lugares.
param(
  [string]$App = "$PSScriptRoot/../src-tauri/target/release/commitly.exe",
  [string]$Out = "$PSScriptRoot/../../saida/Commitly-Setup.exe"
)
$ErrorActionPreference = "Stop"

# Fixo em um commit: uma mudança no Duck só chega aqui quando estas duas linhas mudarem.
$duckUrl = "https://raw.githubusercontent.com/juancerqueiramiranda/duck/e641e75c8de943a31e88224b2cf93324adcaf0f8/public/Duck-Setup.exe"
$duckHash = "5b12500b417e86a8d89d4247dfb316ad1f704d51abefdd5dd5bd0a364b363ff3"
$duck = Join-Path $env:LOCALAPPDATA "Duck/duck.exe"

if (-not (Test-Path $App)) { throw "Compile o app antes: não achei $App" }

$work = Join-Path ([IO.Path]::GetTempPath()) "commitly-instalador-$PID"
New-Item -ItemType Directory -Force $work | Out-Null
try {
  if (-not (Test-Path $duck)) {
    $setup = Join-Path $work "Duck-Setup.exe"
    Invoke-WebRequest $duckUrl -OutFile $setup -UseBasicParsing
    # Pelo .NET, porque o Get-FileHash some quando o PowerShell 7 chama este aqui, como no GitHub.
    $hash = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($setup))) -replace "-"
    if ($hash -ne $duckHash) { throw "O Duck baixado não é o esperado" }
    Start-Process $setup -ArgumentList "/S" -Wait
  }

  Copy-Item "$PSScriptRoot/duck/*" $work
  Copy-Item "$PSScriptRoot/../src-tauri/icons/icon.ico" "$work/icone.ico"
  Copy-Item $App "$work/commitly.exe"

  $utf8 = [Text.UTF8Encoding]::new($false)
  $version = ([IO.File]::ReadAllText("$PSScriptRoot/../src-tauri/tauri.conf.json", $utf8) | ConvertFrom-Json).version
  $config = [IO.File]::ReadAllText("$work/duck.json", $utf8) | ConvertFrom-Json
  $config.version = $version
  $config.files = (Resolve-Path "$work/commitly.exe").Path
  [IO.File]::WriteAllText("$work/duck.json", ($config | ConvertTo-Json -Depth 5), $utf8)

  New-Item -ItemType Directory -Force (Split-Path $Out) | Out-Null
  $made = Join-Path $work "Commitly-Setup.exe"
  # O Duck é um programa de janela: sem -Wait, o PowerShell seguiria antes de ele terminar.
  $run = Start-Process $duck -ArgumentList "gerar `"$work/duck.json`" -o `"$made`"" -Wait -PassThru -NoNewWindow `
    -RedirectStandardOutput "$work/saida.txt" -RedirectStandardError "$work/erro.txt"
  Get-Content "$work/saida.txt", "$work/erro.txt" -Encoding utf8 | Write-Host
  if ($run.ExitCode -ne 0 -or -not (Test-Path $made)) { throw "O Duck não gerou o instalador" }
  Copy-Item $made $Out -Force
}
finally {
  Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue
}
