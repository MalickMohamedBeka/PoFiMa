Unicode true
!include "MUI2.nsh"
!define NOM "PoFiMa"
!define ANCIEN "Pomodoro de lecture"
!define CLE "Software\Microsoft\Windows\CurrentVersion\Uninstall\PoFiMa"
Name "${NOM}"
OutFile "installation\PoFiMa-Installation.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${NOM}"
SetCompressor /SOLID lzma
VIProductVersion "1.4.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de ${NOM}"
VIAddVersionKey /LANG=1036 "FileVersion" "1.4.0"
VIAddVersionKey /LANG=1036 "LegalCopyright" "© 2026 Malick MOHAMED BEKA"
!define MUI_ICON "app\icon.ico"
!define MUI_UNICON "app\icon.ico"
!define MUI_WELCOMEPAGE_TEXT "Lire un article en trois phases : survoler, lire, critiquer.$\r$\n$\r$\n© 2026 Malick MOHAMED BEKA$\r$\n$\r$\nAucun droit d'administrateur n'est nécessaire."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${NOM}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir ${NOM}"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

!macro Fermer
  nsExec::Exec 'taskkill /F /T /IM "${NOM}.exe"'
  Pop $0
  Sleep 800
!macroend

Section
  !insertmacro Fermer
  ; Remplace l'ancienne version, nommée « Pomodoro de lecture »
  nsExec::Exec 'taskkill /F /T /IM "${ANCIEN}.exe"'
  Pop $0
  Sleep 500
  IfFileExists "$LOCALAPPDATA\Programs\${ANCIEN}\${ANCIEN}.exe" 0 +2
  RMDir /r "$LOCALAPPDATA\Programs\${ANCIEN}"
  Delete "$DESKTOP\${ANCIEN}.lnk"
  Delete "$SMPROGRAMS\${ANCIEN}.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PomodoroLecture"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "ma.uib.pomodoro-lecture"
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  File /r "sortie\PoFiMa\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  CreateShortcut "$DESKTOP\${NOM}.lnk" "$INSTDIR\${NOM}.exe"
  CreateShortcut "$SMPROGRAMS\${NOM}.lnk" "$INSTDIR\${NOM}.exe"
  WriteRegStr HKCU "${CLE}" "DisplayName" "${NOM}"
  WriteRegStr HKCU "${CLE}" "DisplayVersion" "1.4.0"
  WriteRegStr HKCU "${CLE}" "Publisher" "Malick MOHAMED BEKA"
  WriteRegStr HKCU "${CLE}" "DisplayIcon" "$INSTDIR\${NOM}.exe"
  WriteRegStr HKCU "${CLE}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKCU "${CLE}" "EstimatedSize" 360000
  WriteRegDWORD HKCU "${CLE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLE}" "NoRepair" 1
SectionEnd

; Les fiches PDF et les réglages sont conservés
Section "Uninstall"
  !insertmacro Fermer
  IfFileExists "$INSTDIR\${NOM}.exe" 0 +2
  RMDir /r "$INSTDIR"
  Delete "$DESKTOP\${NOM}.lnk"
  Delete "$SMPROGRAMS\${NOM}.lnk"
  DeleteRegKey HKCU "${CLE}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "ma.uib.pofima"
SectionEnd
