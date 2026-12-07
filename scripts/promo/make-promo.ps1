$ErrorActionPreference = 'Stop'
$here   = $PSScriptRoot
$root   = Split-Path -Parent (Split-Path -Parent $here)
$venv   = Join-Path $here '.venv'
$py     = Join-Path $venv 'Scripts\python.exe'
$voice  = Join-Path $here 'voices\en_US-lessac-high.onnx'
$mysql  = 'C:\xampp\mysql\bin\mysql.exe'
$email  = 'maria.santos@cleartrack.test'
$video  = Join-Path $here 'out\ClearTrack-promo.mp4'

function Step($msg) { Write-Host "==> $msg" -ForegroundColor Cyan }
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed." } }

if (-not (Test-Path $py)) {
    Step 'Setting up Python tools (first run only)'
    python -m venv --system-site-packages $venv; Check 'Creating venv'
    & $py -m pip install -q --disable-pip-version-check piper-tts imageio-ffmpeg; Check 'pip install'
}
if (-not (Test-Path $voice)) {
    Step 'Downloading narrator voice (first run only)'
    & $py -m piper_tts.download_voices --data-dir (Join-Path $here 'voices') en_US-lessac-high; Check 'Voice download'
}

$cfg = (Join-Path $root 'includes\config.php') -replace '\\', '/'
$dbUser = (& php -r "echo (require '$cfg')['db_user'];")
$env:MYSQL_PWD = (& php -r "echo (require '$cfg')['db_pass'];")
$drop = "DELETE FROM users WHERE email='$email' AND role='student';"

try {
    Step 'Generating voiceover'
    & $py (Join-Path $here 'tts.py') $voice; Check 'Voiceover'
    & $mysql -u $dbUser cleartrack -e $drop; Check 'Database cleanup'
    Step 'Recording the app'
    & $py (Join-Path $here 'record.py') final; Check 'Recording'
    Step 'Building the video'
    & $py (Join-Path $here 'build.py') final $video; Check 'Build'
} finally {
    & $mysql -u $dbUser cleartrack -e $drop
    Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}
Write-Host "Video saved to $video" -ForegroundColor Green
