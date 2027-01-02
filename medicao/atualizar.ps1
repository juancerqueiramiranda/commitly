# Com a 0.5.1 aberta, instala a nova por cima e abre logo em seguida. A nova precisa subir em todas.
param([string]$Old, [string]$Setup)
$ErrorActionPreference = "Stop"
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class N { [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Ri, B; }
 [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w, out R r); }
"@
$exe = Join-Path $env:LOCALAPPDATA "Commitly\commitly.exe"
$bad = 0
foreach ($round in 1..4) {
  Start-Process $Old -ArgumentList "/S" -Wait
  if (-not (Get-Process commitly -ErrorAction SilentlyContinue)) { Start-Process $exe }
  Start-Sleep 12
  $was = @(Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" | Where-Object CommandLine -match "gpu-process.*app.commitly.widget").Count
  if ($round -le 2) { Start-Process $Setup -ArgumentList "/S" -Wait }
  else { # pior caso: fecha a antiga a forca e abre a nova no mesmo instante
    $new = Join-Path $env:TEMP "nova.exe"; Copy-Item $script:kept $new -Force
    $p = Get-Process commitly; $p | Stop-Process -Force; $p.WaitForExit()
    for ($n = 0; $n -lt 40; $n++) { try { Copy-Item $new $exe -Force; break } catch { Start-Sleep -Milliseconds 50 } } }
  $auto = [bool](Get-Process commitly -ErrorAction SilentlyContinue)
  if (-not $auto) { Start-Process $exe }
  Start-Sleep 12
  $script:kept = Join-Path $env:TEMP "guardada.exe"; if ($round -le 2) { Copy-Item $exe $script:kept -Force }
  $app = Get-Process commitly -ErrorAction SilentlyContinue
  $r = [N+R]::new(); $r.T = -1; $w = [N]::FindWindow([NullString]::Value, "Commitly"); if ($w -ne [IntPtr]::Zero) { [void][N]::GetWindowRect($w, [ref]$r) }
  $v = @(Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" | Where-Object CommandLine -like "*app.commitly.widget*")
  $page = @($v | Where-Object CommandLine -match "type=renderer").Count; $gpu = @($v | Where-Object CommandLine -match "type=gpu-process").Count
  $ok = $app -and $r.T -eq 0 -and $page -ge 1 -and $gpu -eq 0
  if (-not $ok) { $bad++ }
  Write-Host "rodada $round ok=$([bool]$ok) abriu-sozinha=$auto antiga-com-gpu=$was vivo=$([bool]$app) topo=$($r.T) paginas=$page gpu=$gpu"
  Get-Process commitly -ErrorAction SilentlyContinue | Stop-Process -Force; Start-Sleep 4
}
if ($bad) { throw "$bad rodadas falharam" }
