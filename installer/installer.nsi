Unicode true
!include "MUI2.nsh"
!define APPNAME "Bidoof Buddy"
!define VERSION "0.11.0"
!define EXE "Bidoof Buddy.exe"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BidoofBuddy"
Name "${APPNAME}"
OutFile "dist\Bidoof-Buddy-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Bidoof Buddy"
InstallDirRegKey HKCU "Software\BidoofBuddy" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Bidoof Buddy ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "A sleepy pixel-art Bidoof who watches The Burrow, cheers your ironman grind and runs clan events.$\r$\n$\r$\nNo admin rights needed. Your settings and keys from the old start.bat version carry over."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Wake Bidoof up now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; close a running Bidoof so files can be replaced
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  SetOutPath "$INSTDIR"
  ; 0.8.1 and older shipped the app as resources\app.asar, which Electron loads ahead of resources\app.
  ; Remove it so the new app folder is the one that runs.
  Delete "$INSTDIR\resources\app.asar"
  RMDir /r "$INSTDIR\resources\app.asar.unpacked"
  RMDir /r "$INSTDIR\resources\app"
  File /r "dist\win-unpacked\*.*"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall Bidoof Buddy.exe"
  CreateDirectory "$SMPROGRAMS\Bidoof Buddy"
  CreateShortcut "$SMPROGRAMS\Bidoof Buddy\Bidoof Buddy.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  CreateShortcut "$SMPROGRAMS\Bidoof Buddy\Uninstall Bidoof Buddy.lnk" "$INSTDIR\Uninstall Bidoof Buddy.exe"
  CreateShortcut "$DESKTOP\Bidoof Buddy.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\BidoofBuddy" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "Your Clan"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Bidoof Buddy.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

; Silent installs come from Bidoof's own updater: start Bidoof again when done.
Function .onInstSuccess
  IfSilent 0 +2
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  Delete "$DESKTOP\Bidoof Buddy.lnk"
  RMDir /r "$SMPROGRAMS\Bidoof Buddy"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  DeleteRegKey HKCU "Software\BidoofBuddy"
  ; settings in %APPDATA%\bidoof-buddy are kept on purpose
SectionEnd
