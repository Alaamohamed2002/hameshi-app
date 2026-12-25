@echo off
setlocal EnableExtensions
set "SRC=%~dp0hameshi-offline-final"
set "DEST=%LOCALAPPDATA%\Hameshi"
title Hameshi
echo.
echo   Hameshi - installing on this PC
echo   ------------------------------
echo.
if not exist "%SRC%\runtime\python.exe" goto broken
if not exist "%DEST%" mkdir "%DEST%" >nul 2>&1
echo   Copying Hameshi to: %DEST%
robocopy "%SRC%" "%DEST%" /E /XD "%SRC%\data" "%SRC%\logs" /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto copyfail
if not exist "%DEST%\data" mkdir "%DEST%\data"
if not exist "%DEST%\data\hameshi.sqlite3" copy /y "%SRC%\app\blank.sqlite3" "%DEST%\data\hameshi.sqlite3" >nul
if not exist "%DEST%\logs" mkdir "%DEST%\logs"
echo   Making the Hameshi icon on the desktop...
powershell -NoProfile -ExecutionPolicy Bypass -File "%DEST%\mklnk.ps1" -Dir "%DEST%" >nul 2>&1
echo   Starting Hameshi...
start "" "%DEST%\runtime\pythonw.exe" "%DEST%\app\launcher.py" --quiet
exit /b 0

:broken
echo   This file was not unpacked completely.
echo   Download Hameshi again and run the same file.
pause
exit /b 1

:copyfail
echo   Windows would not let Hameshi copy itself to:
echo   %DEST%
echo.
echo   Send Instinct a photo of this window.
pause
exit /b 1
