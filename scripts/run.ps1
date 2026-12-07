# ClearTrack one-click launcher: MySQL -> database -> PHP server (PM2) -> browser.
$ErrorActionPreference = 'Stop'
$root    = Split-Path -Parent $PSScriptRoot
$svc     = 'MySQL80'
$mysql   = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
$appUrl  = 'http://127.0.0.1:8000/public/index.html'

function Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }

# 1. MySQL service: enable + start (needs admin once; triggers a UAC prompt)
Step 'Checking MySQL service'
$s = Get-Service $svc -ErrorAction SilentlyContinue
if (-not $s) { throw "MySQL service '$svc' not found. Install MySQL Server 8.0." }
if ($s.Status -ne 'Running') {
    Write-Host "    MySQL is $($s.Status). Requesting admin rights to enable and start it..."
    $cmd = "sc.exe config $svc start= auto | Out-Null; Start-Service $svc"
    Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile', '-Command', $cmd
    $s.Refresh()
    if ($s.Status -ne 'Running') { throw 'MySQL did not start. Run this script again and accept the admin prompt.' }
}
Write-Host '    MySQL running.'

# 2. Config file
$cfg = Join-Path $root 'includes\config.php'
if (-not (Test-Path $cfg)) {
    Copy-Item (Join-Path $root 'includes\config.example.php') $cfg
    Write-Host '    Created includes\config.php from config.example.php - set db_pass in it if root has a password.'
}
$cfgPhp = $cfg -replace '\\', '/'
$dbUser = (& php -r "echo (require '$cfgPhp')['db_user'];")
$env:MYSQL_PWD = (& php -r "echo (require '$cfgPhp')['db_pass'];")

# 3. Database: create + seed if missing
Step 'Checking database'
$exists = & $mysql -u $dbUser -N -e "SHOW DATABASES LIKE 'cleartrack';"
if ($LASTEXITCODE -ne 0) { throw 'Could not log in to MySQL. Check db_user/db_pass in includes\config.php.' }
if (-not $exists) {
    Write-Host '    Creating cleartrack database and demo data...'
    Get-Content (Join-Path $root 'sql\schema.sql') -Raw | & $mysql -u $dbUser
    Get-Content (Join-Path $root 'sql\seed.sql')   -Raw | & $mysql -u $dbUser cleartrack
    if ($LASTEXITCODE -ne 0) { throw 'Database import failed.' }
}
Remove-Item Env:MYSQL_PWD
Write-Host '    Database ready.'

# 4. PHP server via PM2
Step 'Starting web server'
Push-Location $root
try {
    pm2 describe cleartrack-8000 *> $null
    if ($LASTEXITCODE -eq 0) { pm2 restart cleartrack-8000 *> $null } else { pm2 start ecosystem.config.cjs *> $null }
} finally { Pop-Location }
Start-Sleep -Seconds 2

Step "Opening $appUrl"
Start-Process $appUrl
Write-Host ''
Write-Host 'Demo logins: admin@cleartrack.test / Admin123!   library@cleartrack.test / Staff123!   student@cleartrack.test / Student123!' -ForegroundColor Green
