@echo off
setlocal
cd /d "%~dp0"
set "HERE=%~dp0"
set "HERE2=%HERE%"
if "%HERE2:~-1%"=="\" set "HERE2=%HERE2:~0,-1%"
if not exist "logs" mkdir "logs"
set "STAMP=%DATE:~-4%%DATE:~3,2%%DATE:~0,2%-%TIME:~0,2%%TIME:~3,2%%TIME:~6,2%"
set "STAMP=%STAMP: =0%"
set "LOG=%HERE%logs\install-%STAMP%.txt"
set "OUT=%HERE%logs\shortcut-%STAMP%.txt"
title Hameshi - install
echo ===== Hameshi install ===== > "%LOG%"
echo date: %DATE% %TIME% >> "%LOG%"
echo folder: %HERE% >> "%LOG%"
cls
echo.
echo   Hameshi - one time install
echo   --------------------------
echo.
if not exist "data" mkdir "data"

echo   [1/2] Checking the bundled runtime...
"%~dp0runtime\python.exe" -c "import django,whitenoise,tzdata;print('runtime ok',django.get_version())" >> "%LOG%" 2>&1
if errorlevel 1 goto bad_runtime
echo         ok

echo   [2/2] Making the Hameshi shortcut...
echo --- shortcut attempts --- >> "%LOG%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0mklnk.ps1" -Dir "%HERE2%" > "%OUT%" 2>> "%LOG%"
type "%OUT%" >> "%LOG%"
findstr /b /c:"OK " "%OUT%" >nul
if errorlevel 1 goto manual
echo.
echo   Shortcut created here:
for /f "delims=" %%A in ('findstr /b /c:"OK " "%OUT%"') do echo        %%A
echo.
echo   Double click the Hameshi icon on the desktop to open it,
echo   or run "2 - Start Hameshi.bat" in this folder.
echo.
echo   If you still have an older Hameshi folder, delete it and use
echo   this one only, so the icon opens the new version.
echo.
echo   Details: %LOG%
pause
exit /b 0

:bad_runtime
echo.
echo   The bundled runtime did not start.
echo   Send Instinct this file:
echo   %LOG%
echo runtime check FAILED >> "%LOG%"
pause
exit /b 1

:manual
echo.
echo   Windows would not make the shortcut by itself.
echo   No problem - the program still works, and you can make the
echo   icon by hand in 20 seconds:
echo.
echo     1. Right click "2 - Start Hameshi.bat" in this folder.
echo     2. Choose "Send to" then "Desktop (create shortcut)".
echo     3. On the desktop, right click the new shortcut, choose
echo        "Properties", then "Change Icon", then "Browse",
echo        and pick Hameshi.ico in this folder.
echo.
echo   If Windows warns you about the file, click "More info" then
echo   "Run anyway", or right click the .bat, Properties, and tick
echo   "Unblock" at the bottom.
echo.
echo   What happened is saved in:
echo   %LOG%
pause
exit /b 1
