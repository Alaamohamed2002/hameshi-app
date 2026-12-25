param(
  [Parameter(Mandatory=$true)][string]$Dir,
  [string]$Prefer = ''
)
# Makes "Hameshi.lnk" in every desktop folder this machine actually uses, and
# one next to the program itself. Prints one line per attempt:
#   OK <link path>   (target found: yes/no)
#   ERR <folder> <reason>
$ErrorActionPreference = 'Continue'
$target = Join-Path $Dir '2 - Start Hameshi.bat'
$icon   = Join-Path $Dir 'Hameshi.ico'

function Make($folder) {
  if ([string]::IsNullOrWhiteSpace($folder)) { return }
  $folder = $folder.Trim().TrimEnd('\')
  if ($folder.Length -lt 3) { return }
  try {
    if (-not (Test-Path -LiteralPath $folder)) {
      New-Item -ItemType Directory -Path $folder -Force | Out-Null
    }
    if (-not (Test-Path -LiteralPath $folder)) {
      Write-Output ("ERR " + $folder + " folder missing")
      return
    }
    $path = Join-Path $folder 'Hameshi.lnk'
    $ws = New-Object -ComObject WScript.Shell
    $sc = $ws.CreateShortcut($path)
    $sc.TargetPath = $target
    $sc.WorkingDirectory = $Dir
    $sc.IconLocation = "$icon,0"
    $sc.Description = 'Hameshi'
    $sc.WindowStyle = 7
    $sc.Save()
    if (Test-Path -LiteralPath $path) {
      $hasTarget = if (Test-Path -LiteralPath $target) { 'yes' } else { 'no' }
      Write-Output ("OK " + $path + "   (target found: " + $hasTarget + ")")
    } else {
      Write-Output ("ERR " + $folder + " save produced no file")
    }
  } catch {
    Write-Output ("ERR " + $folder + " " + $_.Exception.Message)
  }
}

$seen = @()
$folders = @()
if ($Prefer) { $folders += $Prefer }
try { $folders += [Environment]::GetFolderPath('Desktop') } catch {}
try { $folders += [Environment]::GetFolderPath('DesktopDirectory') } catch {}
if ($env:OneDrive)    { $folders += (Join-Path $env:OneDrive 'Desktop') }
if ($env:USERPROFILE) { $folders += (Join-Path $env:USERPROFILE 'Desktop') }
if ($env:PUBLIC)      { $folders += (Join-Path $env:PUBLIC 'Desktop') }
$folders += $Dir

foreach ($f in $folders) {
  if ([string]::IsNullOrWhiteSpace($f)) { continue }
  $key = $f.Trim().TrimEnd('\').ToLower()
  if ($seen -contains $key) { continue }
  $seen += $key
  Make $f
}
