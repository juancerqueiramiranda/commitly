# Mede memoria e processador do Commitly de medicao, fechado e com o painel aberto. Saida em JSON.
param([Parameter(Mandatory)][string]$Exe, [string[]]$Only = @(), [string]$Out = "medidas.json", [int]$Rounds = 1, [int]$Port = 9333, [int]$LiveId = 0)
$ErrorActionPreference = "Stop"
$id = "app.commitly.medicao"
$std = "msWebOOUI,msPdfOOUI,msSmartScreenProtection"
$more = "$std,SpareRendererForSitePerProcess,Translate,OptimizationHints,MediaRouter,AutofillServerCommunication,msEdgeShoppingAssistant"
$all = [ordered]@{
  "base"       = @("", "0")
  "low"        = @("", "1")
  "inproc"     = @("--in-process-gpu", "0")
  "inproc-low" = @("--in-process-gpu", "1")
  "nogpu"      = @("--disable-gpu", "0")
  "nogpu-low"  = @("--disable-gpu", "1")
  "netin"      = @("--enable-features=NetworkServiceInProcess2", "0")
  "nogpu-in-low" = @("--disable-gpu --in-process-gpu", "1")
  "tudo"       = @("--disable-gpu --in-process-gpu --enable-features=NetworkServiceInProcess2", "1")
}
$names = if ($Only) { $Only } else { $all.Keys }

function Get-Tree($root) {
  $list = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name, CommandLine
  $ids = @($root); $found = @()
  for ($n = 0; $n -lt 4; $n++) { $ids += @($list | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId) }
  $list | Where-Object { $ids -contains $_.ProcessId }
}
function Get-Kind($p) {
  if ($p.CommandLine -match '--utility-sub-type=([\w.]+)') { return ($Matches[1] -split '\.')[-1] }
  if ($p.CommandLine -match '--type=([\w-]+)') { return $Matches[1] }
  if ($p.Name -like "msedge*") { return "navegador" } else { return "app" }
}
function Measure-App($root, $seconds) {
  $tree = @(Get-Tree $root)
  $cpu = { ($tree | ForEach-Object { (Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue).TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum }
  $a = & $cpu; $clock = [Diagnostics.Stopwatch]::StartNew(); Start-Sleep $seconds; $b = & $cpu; $ms = $clock.ElapsedMilliseconds
  $raw = @{}; Get-CimInstance Win32_PerfRawData_PerfProc_Process | ForEach-Object { $raw[[int]$_.IDProcess] = $_ }
  $parts = foreach ($p in $tree) { $r = $raw[[int]$p.ProcessId]; if ($r) {
    [pscustomobject]@{ kind = Get-Kind $p; privateWS = [math]::Round($r.WorkingSetPrivate / 1MB, 1); commit = [math]::Round($r.PrivateBytes / 1MB, 1) } } }
  [pscustomobject]@{
    privateWS = [math]::Round(($parts | Measure-Object privateWS -Sum).Sum, 1); commit = [math]::Round(($parts | Measure-Object commit -Sum).Sum, 1)
    cpuOneCore = [math]::Round(100 * ($b - $a) / $ms, 1); parts = @($parts) }
}
function Invoke-Page($js, $method = "Runtime.evaluate") {
  $url = $null
  for ($n = 0; $n -lt 60 -and -not $url; $n++) {
    try { $url = (Invoke-RestMethod "http://127.0.0.1:$Port/json" | ForEach-Object { $_ } | Where-Object type -eq "page" | Select-Object -First 1).webSocketDebuggerUrl } catch { }
    if (-not $url) { Start-Sleep -Milliseconds 500 }
  }
  if (-not $url) {
    Get-Tree $app.Id | ForEach-Object { Write-Host "$($_.ProcessId) $($_.Name) $($_.CommandLine)" }
    Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -eq $Port | Out-String | Write-Host
    try { Write-Host (Invoke-WebRequest "http://127.0.0.1:$Port/json" -UseBasicParsing).Content } catch { Write-Host "http: $_" }
    throw "pagina nao respondeu"
  }
  $ws = [Net.WebSockets.ClientWebSocket]::new(); $none = [Threading.CancellationToken]::None
  $ws.ConnectAsync([Uri]$url, $none).Wait()
  $msg = @{ id = 1; method = $method; params = @{ expression = $js; awaitPromise = $true; returnByValue = $true } } | ConvertTo-Json -Depth 5 -Compress
  $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
  $ws.SendAsync([ArraySegment[byte]]::new($bytes), "Text", $true, $none).Wait()
  $buf = [byte[]]::new(65536); $whole = [IO.MemoryStream]::new()
  do { $r = $ws.ReceiveAsync([ArraySegment[byte]]::new($buf), $none).Result; $whole.Write($buf, 0, $r.Count) } while (-not $r.EndOfMessage)
  $ws.Dispose()
  $answer = [Text.Encoding]::UTF8.GetString($whole.ToArray())
  if ($answer -match '"exceptionDetails"') { throw $answer }
  $answer
}
# Um ano inteiro inventado, no formato do GitHub. Nao usa a conta de ninguem.
$fill = @'
(async () => {
  for (let n = 0; n < 200 && !(document.readyState === "complete" && typeof accept === "function"); n++) await new Promise((r) => setTimeout(r, 100));
  for (let n = 0; n < 100 && document.getElementById("setup").hidden; n++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 1000));
  const start = new Date(Date.UTC(2026, 0, 4)), weeks = [];
  for (let w = 0; w < 52; w++) weeks.push({ contributionDays: Array.from({ length: 7 }, (_, d) => {
    const at = new Date(start.getTime() + (w * 7 + d) * 864e5), count = (w * 5 + d * 3) % 9 + (w > 45 ? 1 : 0);
    return { date: at.toISOString().slice(0, 10), weekday: d, contributionCount: count, contributionLevel: ["NONE","FIRST_QUARTILE","SECOND_QUARTILE","THIRD_QUARTILE","FOURTH_QUARTILE"][Math.min(4, Math.ceil(count / 2))] };
  }) });
  accept({ data: { viewer: { login: "teste", name: "Teste", avatarUrl: "", contributionsCollection: { contributionYears: [2026, 2025], contributionCalendar: { totalContributions: 1400, weeks } } } } });
  showBoard();
  // Area de mouse vazia: o mouse parado no topo da tela nao segura o painel aberto.
  await invoke("set_layout", { tab: [0, 0], panel: [0, 0] });
  await invoke("set_pinned", { pinned: false }); return "ok";
})()
'@
$frames = '(async () => { let n = 0, worst = 0, last = performance.now(); const t0 = last; await new Promise((end) => { const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; t - t0 < 4000 ? requestAnimationFrame(f) : end(); }; requestAnimationFrame(f); }); return Math.round(n / 4) + " fps, pior " + Math.round(worst) + " ms"; })()'

if ($LiveId) { Measure-App $LiveId 10 | ConvertTo-Json -Depth 6 | Tee-Object $Out; return }

$openJs = '(async () => { const t0 = performance.now(); invoke("set_pinned", { pinned: true }); let first = 0, worst = 0, last = 0; await new Promise((end) => { const f = (t) => { if (document.body.classList.contains("open")) { if (!first) first = t; else worst = Math.max(worst, t - last); last = t; if (t - first > 700) return end(); } requestAnimationFrame(f); }; requestAnimationFrame(f); }); return "abriu em " + Math.round(first - t0) + " ms, pior quadro " + Math.round(worst) + " ms"; })()'
# Sem isto a primeira execucao ligaria o inicio automatico.
$cfg = Join-Path $env:APPDATA $id; New-Item -ItemType Directory -Force $cfg | Out-Null; Set-Content (Join-Path $cfg "configurado") ""
$results = @()
for ($round = 1; $round -le $Rounds; $round++) { foreach ($name in $names) {
  $extra = $all[$name][0]
  if ($extra -notmatch "--disable-features") { $extra += " --disable-features=$std" }
  $env:COMMITLY_ARGS = "--remote-debugging-port=$Port --autoplay-policy=no-user-gesture-required $extra"
  $env:COMMITLY_LOW = $all[$name][1]
  $env:COMMITLY_SEM_MOUSE = "1"
  $app = Start-Process $Exe -PassThru
  try {
    Start-Sleep 4
    [void](Invoke-Page $fill)
    Start-Sleep 14
    $idle = Measure-App $app.Id 5
    $opening = ((Invoke-Page $openJs) | ConvertFrom-Json).result.result.value
    Start-Sleep 4
    $shot = ((Invoke-Page "" "Page.captureScreenshot") | ConvertFrom-Json).result.data
    [IO.File]::WriteAllBytes((Join-Path (Get-Location).Path "tela-$name.png"), [Convert]::FromBase64String($shot))
    $fps = ((Invoke-Page $frames) | ConvertFrom-Json).result.result.value
    $state = ((Invoke-Page 'document.body.classList.contains("open")') | ConvertFrom-Json).result.result.value
    $open = Measure-App $app.Id 5
    [void](Invoke-Page 'invoke("set_pinned", { pinned: false })')
    Start-Sleep 12
    $still = ((Invoke-Page 'document.body.classList.contains("open")') | ConvertFrom-Json).result.result.value
    $after = Measure-App $app.Id 5
    $results += [pscustomobject]@{ name = $name; round = $round; opened = $state; fps = $fps; opening = $opening; stuck = $still; idle = $idle; open = $open; after = $after }
    "{0,-12} parado {1,6}/{2,6} MB {3,5}%  aberto {4,6}/{5,6} MB {6,5}%  fechado {7,6}/{8,6} MB {9,5}%  {10}; {12}; abriu={11} ficou-aberto={13}" -f $name, $idle.privateWS, $idle.commit, $idle.cpuOneCore, $open.privateWS, $open.commit, $open.cpuOneCore, $after.privateWS, $after.commit, $after.cpuOneCore, $fps, $state, $opening, $still | Write-Host
    "            " + (($after.parts | ForEach-Object { "$($_.kind) $($_.privateWS)/$($_.commit)" }) -join ", ") | Write-Host
  } catch { Write-Host "$name falhou: $_" }
  finally {
    $mine = @(Get-Tree $app.Id | ForEach-Object ProcessId)
    Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue
    Start-Sleep 1
    $mine | Where-Object { $_ -ne $app.Id } | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
    Start-Sleep 1
  }
} }
$results | ConvertTo-Json -Depth 6 | Set-Content $Out
Remove-Item $cfg, (Join-Path $env:LOCALAPPDATA $id) -Recurse -Force -ErrorAction SilentlyContinue
