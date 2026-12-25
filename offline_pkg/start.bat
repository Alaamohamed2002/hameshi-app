@echo off
setlocal
cd /d "%~dp0"
title Hameshi
set "PY=%~dp0runtime\python.exe"
set "LN=%~dp0app\launcher.py"
if not exist "%PY%" goto no_runtime
if not exist "%LN%" goto no_runtime
"%PY%" "%LN%" %*
set "RC=%ERRORLEVEL%"
if not "%RC%"=="0" (
  echo.
  echo Press any key to close this window.
  pause >nul
)
exit /b %RC%

:no_runtime
echo.
echo   The runtime or app folder is missing next to this file.
echo   Keep the whole Hameshi folder together (do not move single files out).
echo.
pause
exit /b 1
