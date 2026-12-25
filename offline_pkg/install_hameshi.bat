@echo off
setlocal EnableExtensions
title Hameshi
cd /d "%~dp0"
set "SRC=%~dp0hameshi-offline-final"
set "DEST=%LOCALAPPDATA%\Hameshi"
set "LOG=%TEMP%\hameshi-install.log"
echo ===== Hameshi install ===== > "%LOG%"
echo date: %DATE% %TIME% >> "%LOG%"
echo source: %SRC% >> "%LOG%"
echo target: %DEST% >> "%LOG%"

cls
echo.
echo   Hameshi
echo   -------
echo.
if not exist "%SRC%\runtime\python.exe" goto broken
if not exist "%SRC%\app\launcher.py" goto broken

echo   [1/4] Copying Hameshi to a normal folder on this PC...
echo         %DEST%
if not exist "%DEST%" mkdir "%DEST%" >nul 2>&1
robocopy "%SRC%" "%DEST%" /E /XF hameshi.sqlite3 /XD "%SRC%\logs" /NFL /NDL /NJH /NJS /NP >> "%LOG%" 2>&1
if errorlevel 8 goto copyfail
echo         done.

echo   [2/4] Your notes folder...
if not exist "%DEST%\data" mkdir "%DEST%\data" >nul 2>&1
if not exist "%DEST%\data\hameshi.sqlite3" copy /y "%SRC%\app\blank.sqlite3" "%DEST%\data\hameshi.sqlite3" >nul
if not exist "%DEST%\logs" mkdir "%DEST%\logs" >nul 2>&1
echo         %DEST%\data

echo   [3/4] Checking that it can run here...
"%DEST%\runtime\python.exe" "%DEST%\app\check.py" > "%TEMP%\hameshi-check.txt" 2>&1
set "CHK=%ERRORLEVEL%"
type "%TEMP%\hameshi-check.txt" >> "%LOG%"
if not "%CHK%"=="0" goto checkfail
echo         ok.

echo   [4/4] Putting the Hameshi icon on the desktop...
powershell -NoProfile -ExecutionPolicy Bypass -File "%DEST%\mklnk.ps1" -Dir "%DEST%" >> "%LOG%" 2>&1
echo         done.

echo.
echo   Starting Hameshi now. From next time, just click the Hameshi
echo   icon on the desktop - no files to open.
echo.
start "" "%DEST%\runtime\pythonw.exe" "%DEST%\app\launcher.py" --quiet
timeout /t 8 /nobreak >nul
echo   If the Hameshi window did not open, a small message box will say why.
echo   You can close this window now.
echo.
pause
exit /b 0

:broken
echo   The Hameshi files are not next to this file.
echo   Extract the whole zip first, then run this file from the
echo   extracted folder (not from inside the zip).
echo.
pause
exit /b 1

:copyfail
echo   Windows would not let Hameshi copy itself to:
echo   %DEST%
echo.
echo   Send Instinct a photo of this window.
echo copy failed >> "%LOG%"
pause
exit /b 1

:checkfail
echo   Hameshi copied, but it cannot run on this PC.
echo   The reason is above this line and in:
echo   %TEMP%\hameshi-check.txt
echo.
echo   Send Instinct a photo of this window.
echo check failed >> "%LOG%"
pause
exit /b 1
