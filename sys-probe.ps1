# Computer panel: one long-running probe for main.js - every 3 s one JSON line:
# internet bytes (all adapters) and the busiest programs (CPU % over the last 3 s, memory). Only reads, changes nothing.
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$cores = [Environment]::ProcessorCount
$names = @{ 'claude'='Claude'; 'electron'='GSAssistantSI'; 'chrome'='Chrome'; 'msedge'='Edge'; 'ollama'='Ollama'; 'ollama_llama_server'='Ollama';
  'node'='Node'; 'powershell'='PowerShell'; 'blender'='Blender'; 'obs64'='OBS'; 'steam'='Steam'; 'steamwebhelper'='Steam';
  'chrome-headless-shell'='Built-in browser'; 'agy'='Antigravity'; 'ffmpeg'='FFmpeg'; 'python'='Python'; 'msmpeng'='Windows Defender'; 'dwm'='Windows (display)' }
$prev = @{}
while ($true) {
  $t0 = [DateTime]::UtcNow
  $now = @{}; $mem = @{}
  foreach ($p in Get-Process) {
    if ($p.Id -eq 0 -or $p.Id -eq 4) { continue }
    $k = $p.ProcessName.ToLower(); $n = $names[$k]; if (-not $n) { $n = $p.ProcessName }
    $cpu = 0.0; try { $cpu = $p.TotalProcessorTime.TotalMilliseconds } catch {}
    $now["$($p.Id)"] = @($n, $cpu)
    $mem[$n] = [double]$mem[$n] + $p.WorkingSet64
  }
  $use = @{}
  foreach ($id in $now.Keys) { if ($prev.ContainsKey($id)) { $n = $now[$id][0]; $use[$n] = [double]$use[$n] + ($now[$id][1] - $prev[$id][1]) } }
  $prev = $now
  $top = @($use.GetEnumerator() | Where-Object { $_.Name -ne 'Idle' } | Sort-Object Value -Descending | Select-Object -First 5 | ForEach-Object {
    @{ name = $_.Name; cpu = [math]::Round($_.Value / 30 / $cores, 1); mb = [math]::Round($mem[$_.Name] / 1MB) } })
  $rx = 0; $tx = 0
  foreach ($a in Get-NetAdapterStatistics) { $rx += $a.ReceivedBytes; $tx += $a.SentBytes }
  @{ procs = $top; rx = $rx; tx = $tx } | ConvertTo-Json -Compress -Depth 4
  $left = 3000 - ([DateTime]::UtcNow - $t0).TotalMilliseconds
  if ($left -gt 0) { Start-Sleep -Milliseconds $left }
}
