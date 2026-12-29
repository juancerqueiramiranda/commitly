; Instalar por cima de uma versão antiga é uma atualização, mesmo com a opção "desinstalar antes"
; marcada. Sem isto o desinstalador antigo rodava e levava junto o login e o início automático.
; Fica nesta macro porque ela entra no roteiro depois que $UpdateMode e VERSION já existem.
!macro NSIS_HOOK_PREFINISHPAGE
  !define MUI_CUSTOMFUNCTION_GUIINIT TreatAsUpdate
  Function TreatAsUpdate
    ReadRegStr $0 HKCU "${UNINSTKEY}" "DisplayVersion"
    ${If} $0 != ""
    ${AndIf} $0 != "${VERSION}"
      StrCpy $UpdateMode 1
    ${EndIf}
  FunctionEnd
!macroend

; Ao desinstalar de verdade (não em uma atualização), apaga o acesso ao GitHub e o início automático.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    nsExec::Exec 'cmdkey /delete:github.Commitly'
    Pop $0
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Commitly"
  ${EndIf}
!macroend
