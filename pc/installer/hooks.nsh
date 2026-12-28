; Ao desinstalar de verdade (não em uma atualização), apaga o acesso ao GitHub e o início automático.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    nsExec::Exec 'cmdkey /delete:github.Commitly'
    Pop $0
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Commitly"
  ${EndIf}
!macroend
