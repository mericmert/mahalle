# Voices on Windows, with nothing installed in Windows itself.
#   powershell -ExecutionPolicy Bypass -File tools\voices.ps1 -Setup   downloads the speech model and its tools (about 10 GB) to ..\ses-modeli
#   powershell -ExecutionPolicy Bypass -File tools\voices.ps1          records the lines that are missing
#   powershell -ExecutionPolicy Bypass -File tools\voices.ps1 -Name Ece   only the lines that say the player's name, for this name
# The setup downloads, so ask the player first. A free drive letter stands for the folder meanwhile: some files inside the
# libraries have paths too long for Windows otherwise.
param([switch]$Setup, [string]$Name)
if ($Name) { $env:MAHALLE_NAME = $Name }
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$top = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$project = Split-Path (Split-Path $PSScriptRoot -Parent) -Leaf
$letter = [char[]]'STUVWXYZ' | Where-Object { -not (Test-Path "${_}:\") } | Select-Object -First 1
if (-not $letter) { throw 'no free drive letter' }
subst "${letter}:" $top
$dir = "${letter}:\ses-modeli"; $dl = "$dir\indirilen"; $py = "$dir\python\python.exe"; $tar = "$env:SystemRoot\System32\tar.exe"
function Get-Checked($url, $file, $sha) {
  Invoke-WebRequest $url -OutFile $file -UseBasicParsing
  if ((Get-FileHash $file -Algorithm SHA256).Hash -ne $sha) { Remove-Item $file; throw "wrong checksum: $url" }
}
try {
  if ($Setup) {
    [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
    New-Item -ItemType Directory -Force $dl, "$dir\node", "$dir\python\Lib\site-packages" | Out-Null
    if (-not (Test-Path "$dir\node\node.exe")) {
      $v = 'v26.15.1'; $zip = "node-$v-win-x64.zip"
      Invoke-WebRequest "https://nodejs.org/dist/$v/SHASUMS256.txt" -OutFile "$dl\sums.txt" -UseBasicParsing
      $sha = (Select-String "$dl\sums.txt" -Pattern "^([0-9a-f]{64})\s+$([regex]::Escape($zip))$").Matches[0].Groups[1].Value
      Get-Checked "https://nodejs.org/dist/$v/$zip" "$dl\$zip" $sha
      & $tar -xf "$dl\$zip" -C "$dir\node" --strip-components 1; if ($LASTEXITCODE) { throw 'node' }
    }
    if (-not (Test-Path $py)) {
      Invoke-WebRequest 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip' -OutFile "$dl\python.zip" -UseBasicParsing
      Expand-Archive "$dl\python.zip" "$dir\python" -Force
      $sig = Get-AuthenticodeSignature $py
      if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Python Software Foundation') { throw 'python is not signed by its makers' }
      Set-Content "$dir\python\python312._pth" "python312.zip`r`n.`r`nLib\site-packages`r`nimport site" -Encoding ASCII
      Get-Checked 'https://files.pythonhosted.org/packages/81/58/267b69da183283de67d6f1567dca30b7725f556a5a96451a096e426097e4/pip-26.3.1-py3-none-any.whl' "$dl\pip.whl" '5a08f47025d7d2502ca1434017098ba9ad26ab253cbfde8065aa4accc0d22afb'
      & $tar -xf "$dl\pip.whl" -C "$dir\python\Lib\site-packages"; if ($LASTEXITCODE) { throw 'pip' }
    }
    $env:PYTHONUTF8 = '1'; $env:HF_HOME = "$dir\hf"; $env:HF_HUB_DISABLE_TELEMETRY = '1'
    $pip = '-m', 'pip', 'install', '-q', '--no-cache-dir', '--no-warn-script-location', '--disable-pip-version-check'
    & $py @pip torch==2.9.1 torchaudio==2.9.1 --index-url https://download.pytorch.org/whl/cu126; if ($LASTEXITCODE) { throw 'torch' }
    & $py @pip setuptools wheel huggingface_hub; if ($LASTEXITCODE) { throw 'setuptools' }
    & $py @pip --no-build-isolation voxcpm==2.0.3 soundfile av; if ($LASTEXITCODE) { throw 'voxcpm' }
    & $py -c "from huggingface_hub import snapshot_download as s; import sys; s('openbmb/VoxCPM2', local_dir=sys.argv[1])" "$dir\VoxCPM2"; if ($LASTEXITCODE) { throw 'model' }
    Remove-Item $dl -Recurse -Force
    'ready'
  } else {
    & "$dir\node\node.exe" "${letter}:\$project\tools\make-voices.mjs"
    if ($LASTEXITCODE) { throw 'some lines are not recorded; run this again to go on' }
  }
} finally { Set-Location $top; subst "${letter}:" /D }
