@echo off
setlocal
cd /d "%~dp0"
title Hameshi - stop
echo.
echo   Stopping Hameshi...
echo.
if not exist "%~dp0runtime\python.exe" goto no_runtime
"%~dp0runtime\python.exe" "%~dp0app\launcher.py" --stop
echo.
echo   Press any key to close this window.
pause >nul
exit /b 0

:no_runtime
echo   runtime\python.exe is missing.
pause
exit /b 1
