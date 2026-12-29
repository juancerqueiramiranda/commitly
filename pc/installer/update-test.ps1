# Instala uma versão antiga, atualiza clicando em "Avançar" como uma pessoa faria e confere
# se o login guardado e o início automático continuam lá.
param([Parameter(Mandatory)][string]$Old, [Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = "Stop"

Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class Wizard {
  delegate bool Each(IntPtr win, IntPtr extra);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr extra);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr win);
  [DllImport("user32.dll")] static extern bool IsWindowEnabled(IntPtr win);
  [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr win, int id);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr win, StringBuilder text, int size);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr win, StringBuilder text, int size);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr win, uint message, IntPtr w, IntPtr l);
  // Aperta o botão principal (Avançar, Instalar, Desinstalar, Concluir) das janelas do instalador.
  public static string Next() {
    string pressed = null;
    EnumWindows((win, extra) => {
      var name = new StringBuilder(99); GetClassName(win, name, 99);
      var title = new StringBuilder(199); GetWindowText(win, title, 199);
      if (!IsWindowVisible(win) || name.ToString() != "#32770" || !title.ToString().Contains("Commitly")) return true;
      var button = GetDlgItem(win, 1);
      if (button == IntPtr.Zero || !IsWindowEnabled(button)) return true;
      var label = new StringBuilder(99); GetWindowText(button, label, 99);
      PostMessage(win, 0x111, (IntPtr)1, button);
      pressed = title + " > " + label;
      return true;
    }, IntPtr.Zero);
    return pressed;
  }
}
"@

$dir = Join-Path $env:LOCALAPPDATA "Commitly"
$exe = Join-Path $dir "commitly.exe"
$run = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
function Test-Login { (cmdkey /list:github.Commitly | Out-String) -match "teste" }

Start-Process $Old -ArgumentList "/S" -Wait
$before = (Get-Item $exe).VersionInfo.ProductVersion
cmdkey /generic:github.Commitly /user:teste /pass:invalida | Out-Null
Set-ItemProperty $run -Name Commitly -Value $exe
if (-not (Test-Login)) { throw "O login de teste não foi guardado" }

$wizard = Start-Process $Setup -PassThru
$clock = [System.Diagnostics.Stopwatch]::StartNew()
while (-not $wizard.HasExited) {
  if ($clock.Elapsed.TotalSeconds -gt 90) { $wizard.Kill(); throw "O instalador não terminou" }
  Start-Sleep -Milliseconds 900
  $pressed = [Wizard]::Next()
  if ($pressed) { Write-Host "  $pressed" }
}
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
