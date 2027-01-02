# Tempo ate a janela ir para o topo, com perfil novo e depois com o perfil ja usado.
param([string]$Exe, [string[]]$Order)
$ErrorActionPreference = "Stop"
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class N { [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Ri, B; }
 [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w, out R r); }
"@
$std = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required"
$args_ = @{ base = ""; nogpu = "--disable-gpu"; nogpuin = "--disable-gpu --in-process-gpu"; tudo = "--disable-gpu --in-process-gpu --enable-features=NetworkServiceInProcess2" }
$data = Join-Path $env:LOCALAPPDATA "app.commitly.medicao"
$cfg = Join-Path $env:APPDATA "app.commitly.medicao"; New-Item -ItemType Directory -Force $cfg | Out-Null; Set-Content (Join-Path $cfg "configurado") ""
foreach ($round in 1..3) { foreach ($name in $Order) {
  Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
  $times = foreach ($kind in "novo", "usado") {
    $env:COMMITLY_ARGS = "$std $($args_[$name])"; $env:COMMITLY_LOW = "1"
    $clock = [Diagnostics.Stopwatch]::StartNew(); $app = Start-Process $Exe -PassThru
    $r = [N+R]::new(); $r.T = -1
    while ($r.T -ne 0 -and $clock.Elapsed.TotalSeconds -lt 45) { Start-Sleep -Milliseconds 50; $w = [N]::FindWindow([NullString]::Value, "Commitly"); if ($w -ne [IntPtr]::Zero) { [void][N]::GetWindowRect($w, [ref]$r) } }
    "{0} {1:n1}s" -f $kind, $clock.Elapsed.TotalSeconds
    Start-Sleep 2; $app.Kill(); $app.WaitForExit(); Start-Sleep 3
  }
  Write-Host "rodada $round $name $($times -join ' ')"
} }
