<#
  deploy.ps1 - update TrackJob on the server to the latest version from GitHub.

  Run in PowerShell in the project folder (e.g. C:\apps\trackjob):
      powershell -ExecutionPolicy Bypass -File .\deploy.ps1

  What it does:
    1. git pull            (latest code; stops if there are local changes)
    2. npm ci              (exact package versions from the lock files; falls back to npm install)
    3. npm run build       (builds the React frontend into client\dist)
    4. restarts the Windows service (if installed) and checks that the app answers

  Your data (server\data) and settings (server\.env) are not touched.
#>
param(
  [string]$ServiceName = 'TrackJob'   # name of the Windows service (NSSM)
)

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Run($command) {
  Write-Host "    $command" -ForegroundColor DarkGray
  Invoke-Expression $command
  if ($LASTEXITCODE -ne 0) { throw "Failed: $command (exit code $LASTEXITCODE)" }
}

# Read PORT / HOST from server\.env (defaults: 3000, all addresses)
$port = 3000
$checkHost = '127.0.0.1'
if (Test-Path 'server\.env') {
  foreach ($line in Get-Content 'server\.env') {
    if ($line -match '^\s*PORT\s*=\s*(\d+)') { $port = [int]$Matches[1] }
    if ($line -match '^\s*HOST\s*=\s*(\S+)') { if ($Matches[1] -notin @('0.0.0.0', '::')) { $checkHost = $Matches[1] } }
  }
} else {
  Write-Warning 'server\.env not found - copy server\.env.example to server\.env and adjust it first.'
}

$before = (git rev-parse --short HEAD)

Step 'Getting the latest code from GitHub'
Run 'git pull --ff-only'
$after = (git rev-parse --short HEAD)
if ($before -eq $after) { Write-Host "    Already up to date ($after)." } else { Write-Host "    Updated $before -> $after" }

# Install exact versions from the lock file (npm ci). If the lock file doesn't fit this
# npm version, fall back to npm install and restore the lock file so "git pull" keeps working.
function Install-Packages($folder) {
  $prefix = if ($folder -eq '.') { '' } else { " --prefix $folder" }
  Write-Host "    npm ci$prefix" -ForegroundColor DarkGray
  Invoke-Expression "npm ci --no-audit --no-fund$prefix"
  if ($LASTEXITCODE -eq 0) { return }
  Write-Warning "npm ci failed in '$folder' - trying npm install instead."
  Run "npm install --no-audit --no-fund$prefix"
  git checkout -- (Join-Path $folder 'package-lock.json')
}

Step 'Installing packages (root, server, client)'
Install-Packages '.'
Install-Packages 'server'
Install-Packages 'client'

Step 'Building the frontend'
Run 'npm run build'

$service = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if (-not $service) {
  Write-Host "`nDone - code updated and built ($after)." -ForegroundColor Green
  Write-Warning "No Windows service named '$ServiceName' found. Start the app manually with: npm start"
  exit 0
}

Step "Restarting the service '$ServiceName'"
Restart-Service -Name $ServiceName
Write-Host "    Service restarted."

Step 'Checking that the app answers'
$url = "http://${checkHost}:$port/api/health"
$ok = $false
for ($i = 1; $i -le 10; $i++) {
  Start-Sleep -Seconds 2
  try {
    $response = Invoke-RestMethod -Uri $url -TimeoutSec 3
    if ($response.status -eq 'ok') { $ok = $true; break }
  } catch { }
}
if ($ok) {
  Write-Host "`nDone - TrackJob $after is running ($url)." -ForegroundColor Green
} else {
  Write-Warning "The app did not answer at $url within 20 seconds. Check the service log files."
  exit 1
}
