@echo off
setlocal EnableExtensions
title Hameshi - check
cd /d "%~dp0"
if not exist "%~dp0hameshi-offline-final\runtime\python.exe" goto missing
"%~dp0hameshi-offline-final\runtime\python.exe" "%~dp0hameshi-offline-final\app\launcher.py" --doctor
echo.
echo   Press any key to close this window.
pause >nul
exit /b 0

:missing
echo   The Hameshi files are not next to this file. Extract the whole zip first.
pause
exit /b 1
