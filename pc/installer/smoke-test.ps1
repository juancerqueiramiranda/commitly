# Instala o Commitly, confere na tela se a aba abre e fecha, e desinstala.
param([Parameter(Mandatory)][string]$Setup, [Parameter(Mandatory)][string]$Shots)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $Shots | Out-Null
$Shots = (Resolve-Path $Shots).Path

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class Native {
  [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr win, out Rect rect);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
}
"@
[void][Native]::SetProcessDPIAware()

function Save-Screen($name) {
  $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $bmp = [System.Drawing.Bitmap]::new($b.Width, $b.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $g.Dispose()
  $bmp.Save((Join-Path $Shots "$name.png"))
  return $bmp
}

# O fundo da aba é quase preto; atrás dela o teste põe uma janela branca.
function Test-Dark($x, $y) {
  $bmp = [System.Drawing.Bitmap]::new(1, 1)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($x, $y, 0, 0, $bmp.Size)
  $c = $bmp.GetPixel(0, 0)
  $g.Dispose(); $bmp.Dispose()
  return ($c.R + $c.G + $c.B) -lt 120
}

function Wait-Panel([bool]$open, $seconds, $what) {
  $limit = (Get-Date).AddSeconds($seconds)
  while ((Test-Dark $script:x $script:panelY) -ne $open) {
    if ((Get-Date) -gt $limit) { (Save-Screen "falha").Dispose(); throw "Não aconteceu em $seconds s: $what" }
    Start-Sleep -Milliseconds 200
  }
  Write-Host "ok: $what"
}

Start-Process $Setup -ArgumentList "/S" -Wait
$dir = Join-Path $env:LOCALAPPDATA "Commitly"
$exe = Join-Path $dir "commitly.exe"
if (-not (Test-Path $exe)) { throw "O app não foi instalado em $dir" }
Write-Host "ok: instalou"

$white = Start-Process pwsh -PassThru -ArgumentList '-NoProfile', '-Command', @'
"Add-Type -AssemblyName System.Windows.Forms; $f = [System.Windows.Forms.Form]::new(); $f.BackColor = 'White'; $f.WindowState = 'Maximized'; [void]$f.ShowDialog()"
'@
Start-Sleep 5
[void][Native]::SetCursorPos(5, 600)
$state = 0
[void][Native]::SHQueryUserNotificationState([ref]$state)
Write-Host "estado de notificação do Windows: $state"

$app = Start-Process $exe -PassThru
try {
  $win = [IntPtr]::Zero
  for ($i = 0; $i -lt 100 -and $win -eq [IntPtr]::Zero; $i++) {
    Start-Sleep -Milliseconds 200
    $win = [Native]::FindWindow([NullString]::Value, "Commitly")
  }
  if ($win -eq [IntPtr]::Zero) { throw "A janela não apareceu" }
  # A janela nasce no meio da tela e vai para o topo quando o WebView2 termina de abrir.
  # Na primeira vez isso leva uns 7 segundos nesta máquina, e às vezes passa de 10.
  $rect = [Native+Rect]::new()
  $clock = [System.Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Milliseconds 200
    [void][Native]::GetWindowRect($win, [ref]$rect)
  } while ($rect.Top -ne 0 -and $clock.Elapsed.TotalSeconds -lt 40)
  if ($rect.Top -ne 0) { (Save-Screen "falha").Dispose(); throw "A janela não foi para o topo da tela: $($rect.Top)" }
  Write-Host ("foi para o topo em {0:n1} s" -f $clock.Elapsed.TotalSeconds)
  Write-Host "janela: $($rect.Left),$($rect.Top) a $($rect.Right),$($rect.Bottom)"
  $scale = ($rect.Right - $rect.Left) / 680
  # Entre o texto e a borda direita: sem letras, só o fundo do painel.
  $x = [int](($rect.Left + $rect.Right) / 2 + 250 * $scale)
  $panelY = [int]($rect.Top + 70 * $scale)
  $middle = [int](($rect.Left + $rect.Right) / 2)

  Wait-Panel $true 60 "abriu sozinho na primeira vez"
  (Save-Screen "1-primeira-vez").Dispose()
  Wait-Panel $false 15 "fechou sozinho, sem o mouse"
  Start-Sleep 1
  (Save-Screen "2-aba-fechada").Dispose()
  if (-not (Test-Dark ($middle - [int](70 * $scale)) ($rect.Top + [int](11 * $scale)))) { throw "A aba fechada sumiu" }

  [void][Native]::SetCursorPos($middle, $rect.Top + 3)
  Wait-Panel $true 5 "abriu com o mouse"
  Start-Sleep 1
  (Save-Screen "3-com-o-mouse").Dispose()
  [void][Native]::SetCursorPos(5, 600)
  Wait-Panel $false 5 "fechou quando o mouse saiu"

  # A placa de vídeo e a rede em processos próprios somavam uns 100 MB. Se o WebView2 parar de aceitar
  # as opções do tauri.conf.json, o app continua funcionando e só este teste percebe.
  $view = @(Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" | Where-Object CommandLine -like "*app.commitly.widget*")
  if (-not $view) { throw "Não achei os processos do WebView2" }
  $extra = @($view | Where-Object CommandLine -match "--type=gpu-process|network\.mojom\.NetworkService")
  if ($extra) { throw "O WebView2 abriu processos a mais: $($extra.CommandLine -join ' | ')" }
  $memory = ($view + $app | ForEach-Object { (Get-Process -Id ($_.ProcessId ?? $_.Id)).PrivateMemorySize64 } | Measure-Object -Sum).Sum / 1MB
  Write-Host ("ok: {0} processos do WebView2, {1:n0} MB reservados" -f $view.Count, $memory)
}
finally {
  if (-not $app.HasExited) { $app.Kill(); $app.WaitForExit() }
  if (-not $white.HasExited) { $white.Kill() }
}

Start-Process (Join-Path $dir "uninstall.exe") -ArgumentList "/S" -Wait
for ($i = 0; $i -lt 50 -and (Test-Path $exe); $i++) { Start-Sleep -Milliseconds 200 }
if (Test-Path $exe) { throw "O app continuou no lugar depois de desinstalar" }
$run = Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name Commitly -ErrorAction SilentlyContinue
if ($run) { throw "O início automático ficou para trás" }
Write-Host "ok: desinstalou sem deixar o início automático"
