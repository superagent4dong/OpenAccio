; OpenAccio Windows 安装器（NSIS 3.x）
; 用法：makensis -DVERSION=0.5.0 -DSOURCE_DIR=C:\path\OpenAccio-0.5.0 -DOUT_FILE=C:\path\OpenAccio-Setup-0.5.0-x64.exe OpenAccio.nsi
Unicode True
!include "MUI2.nsh"
!include "x64.nsh"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!ifndef SOURCE_DIR
  !error "SOURCE_DIR is required"
!endif
!ifndef OUT_FILE
  !error "OUT_FILE is required"
!endif
!define APPNAME "OpenAccio"
Name "${APPNAME} ${VERSION}"
OutFile "${OUT_FILE}"
InstallDir "$LOCALAPPDATA\Programs\OpenAccio"
InstallDirRegKey HKCU "Software\OpenAccio" "InstallDir"
RequestExecutionLevel user
SetCompressor zlib
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "OpenAccio"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "OpenAccio Windows installer"
VIAddVersionKey "CompanyName" "OpenAccio contributors"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\OpenAccio.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "SimpChinese"
!insertmacro MUI_LANGUAGE "English"

Section "OpenAccio"
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "OpenAccio 仅支持 64 位 Windows 10/11。"
    Abort
  ${EndIf}
  SetOutPath "$INSTDIR"
  File /r "${SOURCE_DIR}\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\OpenAccio.lnk" "$INSTDIR\OpenAccio.exe"
  CreateDirectory "$SMPROGRAMS\OpenAccio"
  CreateShortcut "$SMPROGRAMS\OpenAccio\OpenAccio.lnk" "$INSTDIR\OpenAccio.exe"
  CreateShortcut "$SMPROGRAMS\OpenAccio\卸载 OpenAccio.lnk" "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\OpenAccio" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "DisplayName" "OpenAccio"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "Publisher" "OpenAccio contributors"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\OpenAccio.lnk"
  RMDir /r "$SMPROGRAMS\OpenAccio"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\OpenAccio"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenAccio"
SectionEnd
