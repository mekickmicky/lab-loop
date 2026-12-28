# ให้ Microsoft Defender สแกนตัวติดตั้งและไฟล์ extension
$mp = (Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Select-Object -Last 1).FullName
if (-not $mp) { $mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" }
Get-MpComputerStatus | Select-Object AMServiceEnabled, AntivirusEnabled, RealTimeProtectionEnabled, AntivirusSignatureVersion | Format-List | Out-Host
& $mp -SignatureUpdate | Out-Host
$zip = "$env:TEMP\lab-loop-extension.zip"
Push-Location ..; git archive --format=zip --prefix=lab-loop/ -o $zip HEAD README.md background.js bridge.js lab-loop.js latest.json manifest.json update-store.js update.html update.js; Pop-Location
foreach ($file in @($zip) + (Get-ChildItem dist\*.exe).FullName) {
  Write-Host "== $file"
  & $mp -Scan -ScanType 3 -File $file -DisableRemediation | Out-Host
  Write-Host "exit $LASTEXITCODE"
}
Get-MpThreatDetection -ErrorAction SilentlyContinue | Select-Object ThreatID, Resources | Format-List | Out-Host
