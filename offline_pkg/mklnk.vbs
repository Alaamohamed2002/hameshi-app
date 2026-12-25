Option Explicit
Dim desk, dir, sh, lnk
If WScript.Arguments.Count < 2 Then
  WScript.Echo "vbs: missing arguments"
  WScript.Quit 1
End If
desk = WScript.Arguments(0)
dir = WScript.Arguments(1)
Set sh = CreateObject("WScript.Shell")
Set lnk = sh.CreateShortcut(desk & "\Hameshi.lnk")
lnk.TargetPath = dir & "2 - Start Hameshi.bat"
lnk.WorkingDirectory = dir
lnk.IconLocation = dir & "Hameshi.ico,0"
lnk.Description = "Hameshi"
lnk.WindowStyle = 7
lnk.Save
WScript.Echo "vbs: created " & desk & "\Hameshi.lnk"
