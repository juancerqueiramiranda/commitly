# Abre o Chrome com várias abas, leva o mouse até a aba do Commitly e confere se a
# prévia que o Chrome mostra ao passar o mouse some, em vez de ficar embaixo do painel.
param([Parameter(Mandatory)][string]$Setup, [Parameter(Mandatory)][string]$Shots)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force $Shots | Out-Null
$Shots = (Resolve-Path $Shots).Path

Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class Mouse {
  [StructLayout(LayoutKind.Sequential)] struct Rect { public int Left, Top, Right, Bottom; }
  delegate bool Each(IntPtr win, IntPtr extra);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr extra);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr win);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr win, out Rect rect);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr win, StringBuilder name, int size);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern void mouse_event(uint flags, int x, int y, uint data, IntPtr extra);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public static void Move(int x, int y) { SetCursorPos(x, y); mouse_event(1, 0, 0, 0, IntPtr.Zero); }
  public static void Click() { mouse_event(2, 0, 0, 0, IntPtr.Zero); mouse_event(4, 0, 0, 0, IntPtr.Zero); }
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr win, int how);
  // A máquina de teste abre um terminal por cima do Chrome no meio do caminho.
  public static void HideTerminals() {
    EnumWindows((win, extra) => {
      var name = new StringBuilder(99); GetClassName(win, name, 99);
      if (IsWindowVisible(win) && (name.ToString() == "CASCADIA_HOSTING_WINDOW_CLASS" || name.ToString() == "ConsoleWindowClass")) ShowWindow(win, 6);
      return true;
    }, IntPtr.Zero);
  }
  // A prévia é uma janela pequena do próprio Chrome.
  public static bool Preview() {
    bool found = false;
    EnumWindows((win, extra) => {
      var name = new StringBuilder(99); GetClassName(win, name, 99);
      Rect r; GetWindowRect(win, out r);
      int width = r.Right - r.Left;
      if (IsWindowVisible(win) && name.ToString().StartsWith("Chrome_WidgetWin") && width > 40 && width < 600) found = true;
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
"@
[void][Mouse]::SetProcessDPIAware()
$screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$middle = [int]($screen.Width / 2)

function Save-Screen($name) {
  $bmp = [System.Drawing.Bitmap]::new($screen.Width, $screen.Height)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
  $g.Dispose(); $bmp.Save((Join-Path $Shots "$name.png")); $bmp.Dispose()
}
# O Chrome só mostra a prévia na janela ativa, por isso o clique na página.
function Rest { [Mouse]::HideTerminals(); [Mouse]::Move(20, 500); [Mouse]::Click(); Start-Sleep 2 }
function Climb($x, $top, $step, $wait) {
  for ($y = 200; $y -gt $top; $y -= $step) { [Mouse]::Move($x, $y); Start-Sleep -Milliseconds $wait }
  [Mouse]::Move($x, $top)
}
function Assert-Preview([bool]$expected, $what) {
  if ([Mouse]::Preview() -ne $expected) { Save-Screen "falha-chrome"; throw "Não aconteceu: $what" }
  Write-Host "ok: $what"
}

$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$profile = Join-Path $env:RUNNER_TEMP "perfil-chrome"
$pages = 1..9 | ForEach-Object { "https://example.com/?aba=$_" }
Start-Process $chrome -ArgumentList (@("--user-data-dir=$profile", "--no-first-run", "--no-default-browser-check", "--start-maximized") + $pages)
Start-Sleep 12
Rest
Climb $middle 12 12 15
Start-Sleep 2
Assert-Preview $true "sem o Commitly, o Chrome mostra a prévia da aba"
Rest

Start-Process $Setup -ArgumentList "/S" -Wait
$app = Start-Process (Join-Path $env:LOCALAPPDATA "Commitly\commitly.exe") -PassThru
try {
  Start-Sleep 30
  Rest
  foreach ($speed in @(@("rápido", 40, 8), @("médio", 12, 15), @("devagar", 4, 25), @("bem devagar", 2, 45))) {
    # Sem esta conferência, um Chrome coberto por outra janela passaria no teste.
    Climb ($middle - 200) 14 12 15
    Start-Sleep 2
    Assert-Preview $true "longe do Commitly, a prévia aparece"
    Rest
    Climb $middle 3 $speed[1] $speed[2]
    Start-Sleep 2
    Assert-Preview $false "subindo $($speed[0]), nenhuma prévia embaixo do painel"
    Save-Screen "chrome-$($speed[0])"
    Rest
  }
  # Entra com a prévia já aberta, vindo de uma aba do lado.
  Climb ($middle + 80) 28 12 15
  Start-Sleep 2
  Assert-Preview $true "ao lado do Commitly, a prévia aparece normalmente"
  [Mouse]::Move($middle + 20, 8)
  Start-Sleep 2
  Assert-Preview $false "a prévia que já estava aberta some ao entrar no painel"
  Rest
  Climb ($middle - 200) 12 12 15
  Start-Sleep 2
  Assert-Preview $true "depois disso, o Chrome continua mostrando as prévias"
}
finally {
  if (-not $app.HasExited) { $app.Kill(); $app.WaitForExit() }
  Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force
}
