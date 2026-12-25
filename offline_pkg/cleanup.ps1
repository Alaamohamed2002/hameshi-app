param(
  [int]$Port = 8765,
  [string]$Dir = ''
)
# Stops only Hameshi's own leftover processes: python/pythonw whose command line
# runs manage.py runserver on our port, or anything started from this folder.
# Prints one line per process it stops, and nothing when there is nothing to stop.
$ErrorActionPreference = 'Continue'
try {
  $procs = Get-CimInstance Win32_Process -Filter "Name='python.exe' OR Name='pythonw.exe'"
} catch {
  Write-Output ("cleanup: cannot list processes: " + $_.Exception.Message)
  exit 0
}
$killed = 0
foreach ($p in $procs) {
  $cmd = $p.CommandLine
  if (-not $cmd) { continue }
  $isOurs = $false
  # anything running our server, from this folder or any other Hameshi copy
  if ($cmd -match 'runserver' -and ($cmd -match 'hameshi' -or $cmd -match 'serve\.py')) { $isOurs = $true }
  if ($cmd -match 'manage\.py' -and $cmd -match 'runserver' -and $cmd -match ([string]$Port)) { $isOurs = $true }
  if ($Dir -and $cmd.ToLower().Contains($Dir.ToLower())) { $isOurs = $true }
  if (-not $isOurs) { continue }
  Write-Output ("cleanup: stopping " + $p.ProcessId + " :: " + $cmd)
  try {
    Stop-Process -Id $p.ProcessId -Force -ErrorAction Stop
    $killed++
  } catch {
    Write-Output ("cleanup: could not stop " + $p.ProcessId + " :: " + $_.Exception.Message)
  }
}
if ($killed -eq 0) { Write-Output "cleanup: nothing to stop" } else { Write-Output ("cleanup: stopped " + $killed) }
