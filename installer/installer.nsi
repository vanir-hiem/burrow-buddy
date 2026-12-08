Unicode true
!include "MUI2.nsh"
!define APPNAME "Burrow Buddy"
!define VERSION "0.25.0"
!define EXE "Burrow Buddy.exe"
!define OLDEXE "Bidoof Buddy.exe"
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BurrowBuddy"
!define OLDUNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\BidoofBuddy"
Name "${APPNAME}"
OutFile "dist\Burrow-Buddy-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Burrow Buddy"
InstallDirRegKey HKCU "Software\BurrowBuddy" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEPAGE_TITLE "Burrow Buddy ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Your OSRS character on the desktop. Watches The Burrow, cheers your ironman grind and runs clan events.$\r$\n$\r$\nNo admin rights needed. This replaces Bidoof Buddy; your settings and keys carry over."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Start Burrow Buddy now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  ; close a running copy (the old Bidoof Buddy too) so files can be replaced
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  nsExec::Exec 'taskkill /IM "${OLDEXE}" /F'
  Sleep 800
  ; 0.13.0: the app was renamed. Remove the old Bidoof Buddy program files, shortcuts and uninstall entry (settings stay).
  RMDir /r "$LOCALAPPDATA\Programs\Bidoof Buddy"
  Delete "$DESKTOP\Bidoof Buddy.lnk"
  RMDir /r "$SMPROGRAMS\Bidoof Buddy"
  DeleteRegKey HKCU "${OLDUNINSTKEY}"
  DeleteRegKey HKCU "Software\BidoofBuddy"
  SetOutPath "$INSTDIR"
  ; 0.8.1 and older shipped the app as resources\app.asar, which Electron loads ahead of resources\app.
  ; Remove it so the new app folder is the one that runs.
  Delete "$INSTDIR\resources\app.asar"
  RMDir /r "$INSTDIR\resources\app.asar.unpacked"
  RMDir /r "$INSTDIR\resources\app"
  File /r "dist\win-unpacked\*.*"
  File "icon.ico"
  WriteUninstaller "$INSTDIR\Uninstall Burrow Buddy.exe"
  CreateDirectory "$SMPROGRAMS\Burrow Buddy"
  CreateShortcut "$SMPROGRAMS\Burrow Buddy\Burrow Buddy.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  CreateShortcut "$SMPROGRAMS\Burrow Buddy\Uninstall Burrow Buddy.lnk" "$INSTDIR\Uninstall Burrow Buddy.exe"
  CreateShortcut "$DESKTOP\Burrow Buddy.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "Software\BurrowBuddy" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayName" "${APPNAME}"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTKEY}" "Publisher" "Your Clan"
  WriteRegStr HKCU "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Uninstall Burrow Buddy.exe"'
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTKEY}" "NoRepair" 1
SectionEnd

; Silent installs come from the app's own updater: start it again when done.
Function .onInstSuccess
  IfSilent 0 +2
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Section "Uninstall"
  nsExec::Exec 'taskkill /IM "${EXE}" /F'
  Sleep 800
  Delete "$DESKTOP\Burrow Buddy.lnk"
  RMDir /r "$SMPROGRAMS\Burrow Buddy"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${UNINSTKEY}"
  DeleteRegKey HKCU "Software\BurrowBuddy"
  ; settings in %APPDATA%\burrow-buddy (and the older backup in %APPDATA%\bidoof-buddy) are kept on purpose
SectionEnd
