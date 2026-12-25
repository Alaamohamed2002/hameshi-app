@echo off
setlocal
cd /d "%~dp0"
set "HERE=%~dp0"
set "HERE2=%HERE%"
if "%HERE2:~-1%"=="\" set "HERE2=%HERE2:~0,-1%"
title Hameshi - install
if not exist "logs" mkdir "logs"
set "STAMP=%DATE:~-4%%DATE:~3,2%%DATE:~0,2%-%TIME:~0,2%%TIME:~3,2%%TIME:~6,2%"
set "STAMP=%STAMP: =0%"
set "LOG=%HERE%logs\install-%STAMP%.txt"
set "OUT=%HERE%logs\shortcut-%STAMP%.txt"
set "OUT2=%HERE%logs\check-%STAMP%.txt"
set "PY=%HERE%runtime\python.exe"
echo ===== Hameshi install ===== > "%LOG%"
echo date: %DATE% %TIME% >> "%LOG%"
echo folder: %HERE% >> "%LOG%"
cls
echo.
echo   Hameshi - one time install
echo   --------------------------
echo.
if not exist "data" mkdir "data"

echo   [1/3] Checking the bundled runtime and the app...
if not exist "%PY%" goto bad_runtime
"%PY%" "%HERE%app\check.py" > "%OUT2%" 2>&1
set "CHK=%ERRORLEVEL%"
type "%OUT2%"
type "%OUT2%" >> "%LOG%"
if not "%CHK%"=="0" goto bad_project
echo         ok

echo   [2/3] Clearing the Windows "downloaded file" block...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-ChildItem -LiteralPath '%HERE2%' -Recurse -File -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue" >> "%LOG%" 2>&1
echo         ok

echo   [3/3] Making the Hameshi shortcut...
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
echo   The bundled runtime is missing (runtime\python.exe).
echo   The folder was not extracted completely - extract the whole zip again.
echo runtime missing >> "%LOG%"
pause
exit /b 1

:bad_project
echo.
echo   The app itself did not load. The lines above say why, and they are
echo   saved in:
echo   %LOG%
echo.
echo   Send Instinct a photo of this window.
echo project check FAILED >> "%LOG%"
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
echo   What happened is saved in:
echo   %LOG%
pause
exit /b 1
