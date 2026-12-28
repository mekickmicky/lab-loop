; บางเครื่องรัน PowerShell ไม่ได้ ตัวเช็คเดิมของ electron-builder จึงวนแล้วเลิกติดตั้ง ใช้ taskkill แทน (แบบเดียวกับ app-lumivara)
!macro customCheckAppRunning
  ${if} ${isUpdated}
    Sleep 1500
  ${endIf}
  nsExec::Exec `"$SYSDIR\cmd.exe" /C taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
  Pop $0
  Sleep 1500
!macroend

!macro customUnInstallCheck
  ${if} $R0 != 0
    DetailPrint "Old uninstaller returned $R0; installing over the old files."
  ${endIf}
!macroend

!macro customUnInstallCheckCurrentUser
  !insertmacro customUnInstallCheck
!macroend
