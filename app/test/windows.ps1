# ติดตั้งรุ่นเก่า เปิด แล้วให้มันอัปเดตตัวเองเป็นรุ่นใหม่จากเซิร์ฟเวอร์ในเครื่อง
$ErrorActionPreference = 'Stop'
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version
$dir = "$env:LOCALAPPDATA\Programs\lab-loop"
$exe = "$dir\Lab Loop.exe"

Start-Process -Wait "dist-old\Lab-Loop-Setup-1.0.1.exe" -ArgumentList '/S'
if (-not (Test-Path $exe)) { Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Depth 1 | Out-Host; throw 'install failed' }
Start-Process $exe -ArgumentList '--remote-debugging-port=9333'
node test/panel.mjs 9333 1.0.1
if ($LASTEXITCODE) { throw 'panel did not open after install' }
Stop-Process -Name 'Lab Loop' -Force; Start-Sleep 3

"provider: generic`nurl: http://127.0.0.1:8123`nupdaterCacheDirName: lab-loop-updater" | Set-Content "$dir\resources\app-update.yml"
$server = Start-Process python -ArgumentList '-m','http.server','8123','--bind','127.0.0.1','--directory','dist' -PassThru -WindowStyle Hidden
Start-Process $exe
$shell = New-Object -ComObject WScript.Shell
$done = $false
foreach ($i in 1..50) {
  Start-Sleep 3
  $asar = "$dir\resources\app.asar"
  if ((Test-Path $asar) -and (Select-String -Path $asar -Pattern "`"version`": `"$version`"" -SimpleMatch -Quiet)) { $done = $true; break }
  if ($i -ge 4 -and $i -le 8) { [void]$shell.AppActivate('Lab Loop'); $shell.SendKeys('{ENTER}') }
}
Get-Content "$env:APPDATA\*\updater.log" -ErrorAction SilentlyContinue | Out-Host
if (-not $done) { throw 'update did not install' }
Start-Sleep 12
if (-not (Get-Process 'Lab Loop' -ErrorAction SilentlyContinue)) { throw 'app did not reopen after update' }
Stop-Process -Name 'Lab Loop' -Force; Start-Sleep 3
Start-Process $exe -ArgumentList '--remote-debugging-port=9333'
node test/panel.mjs 9333 $version
if ($LASTEXITCODE) { throw 'panel did not open after update' }
Stop-Process -Name 'Lab Loop' -Force
Stop-Process $server
