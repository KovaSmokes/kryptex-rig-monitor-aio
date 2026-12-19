; Rig Stats' portable launcher. electron-builder's own one unpacks the whole app (about 300 MB) into Temp on every launch
; and deletes it on exit, which makes every start slow. This one unpacks once per version into the user's local app
; data, and later launches start the app from there straight away. Older versions are removed when they're not running.
; It replaces electron-builder's templates/nsis/portable.nsi at install time (see portable.js).
!include "common.nsh"
!include "extractAppPackage.nsh"
!define /date RIGSTATS_BUILD "%Y%m%d%H%M%S"

CRCCheck off
WindowIcon Off
AutoCloseWindow True
RequestExecutionLevel ${REQUEST_EXECUTION_LEVEL}

Function .onInit
  SetSilent silent
  !insertmacro check64BitAndSetRegView
FunctionEnd

Section
  StrCpy $R9 "$LOCALAPPDATA\Rig Stats\app"
  StrCpy $INSTDIR "$R9\${VERSION}-${RIGSTATS_BUILD}"

  ; Already unpacked and complete: start it.
  IfFileExists "$INSTDIR\ready.txt" 0 unpack
  IfFileExists "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0 unpack
  IfFileExists "$INSTDIR\resources\app.asar" run unpack

  unpack:
    RMDir /r $INSTDIR
    CreateDirectory $INSTDIR
    SetOutPath $INSTDIR
    !insertmacro extractEmbeddedAppPackage
    ClearErrors
    FileOpen $0 "$INSTDIR\ready.txt" w
    FileWrite $0 "${VERSION}"
    FileClose $0

    ; Remove other unpacked versions. A folder that can't be renamed is still in use, so it's left for next time.
    FindFirst $1 $2 "$R9\*"
    cleanup:
      StrCmp $2 "" cleaned
      StrCmp $2 "." next
      StrCmp $2 ".." next
      StrCmp "$R9\$2" "$INSTDIR" next
      ClearErrors
      Rename "$R9\$2" "$R9\$2.old"
      IfErrors next
      RMDir /r "$R9\$2.old"
    next:
      FindNext $1 $2
      Goto cleanup
    cleaned:
    FindClose $1

  run:
  SetOutPath $INSTDIR
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "${APP_FILENAME}").r0'
  ${StdUtils.GetAllParameters} $R0 0
  Exec '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $R0'
SectionEnd
