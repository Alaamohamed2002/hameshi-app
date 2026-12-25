@echo off
setlocal EnableExtensions
title Hameshi
cd /d "%~dp0"
if not exist "%~dp0hameshi-offline-final\runtime\python.exe" goto missing
if not exist "%~dp0hameshi-offline-final\app\launcher.py" goto missing
"%~dp0hameshi-offline-final\runtime\python.exe" "%~dp0hameshi-offline-final\app\launcher.py"
if errorlevel 1 goto failed
echo.
echo   Hameshi is open in its own window. You can close this one.
timeout /t 8 /nobreak >nul
exit /b 0

:missing
echo.
echo   The Hameshi files are not next to this file.
echo.
echo   Extract the WHOLE zip first (right click the zip, "Extract All"),
echo   then open the extracted folder and double-click this file again.
echo   Running it from inside the zip does not work.
echo.
pause
exit /b 1

:failed
echo.
echo   Hameshi did not open. The reason is printed above, and it is also
echo   saved in hameshi-offline-final\logs\
echo.
echo   Send Instinct a photo of this window.
pause
exit /b 1
