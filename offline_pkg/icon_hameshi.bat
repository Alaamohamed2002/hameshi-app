@echo off
setlocal EnableExtensions
title Hameshi - desktop icon
cd /d "%~dp0"
set "PKG=%~dp0hameshi-offline-final"
if not exist "%PKG%\runtime\python.exe" goto missing
echo.
echo   Putting the Hameshi icon on the desktop...
powershell -NoProfile -ExecutionPolicy Bypass -File "%PKG%\mklnk.ps1" -Dir "%PKG%"
echo.
echo   If a line above starts with OK, the icon is on the desktop and it
echo   starts Hameshi with no black window at all.
echo.
pause
exit /b 0

:missing
echo   The Hameshi files are not next to this file. Extract the whole zip first.
pause
exit /b 1
