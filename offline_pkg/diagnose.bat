@echo off
setlocal
cd /d "%~dp0"
title Hameshi - diagnose
echo.
echo   Hameshi - diagnosis. This changes nothing; it only looks.
echo.
if not exist "%~dp0runtime\python.exe" goto no_runtime
"%~dp0runtime\python.exe" "%~dp0app\launcher.py" --doctor
echo.
echo   Press any key to close this window.
pause >nul
exit /b 0

:no_runtime
echo   runtime\python.exe is missing - the folder was not extracted completely.
echo.
pause
exit /b 1
