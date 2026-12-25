@echo off
setlocal
cd /d "%~dp0"
set "HERE=%~dp0"
set "HERE2=%HERE%"
if "%HERE2:~-1%"=="\" set "HERE2=%HERE2:~0,-1%"
set "PORT=8765"
set "URL=http://127.0.0.1:8765/new/"
if not exist "logs" mkdir "logs"
set "STAMP=%DATE:~-4%%DATE:~3,2%%DATE:~0,2%-%TIME:~0,2%%TIME:~3,2%%TIME:~6,2%"
set "STAMP=%STAMP: =0%"
set "LOG=%HERE%logs\start-%STAMP%.txt"
title Hameshi
echo ===== Hameshi start ===== > "%LOG%"
echo date: %DATE% %TIME% >> "%LOG%"
echo folder: %HERE% >> "%LOG%"
if not exist "data" mkdir "data"
if not exist "data\hameshi.sqlite3" copy /y "%~dp0app\blank.sqlite3" "data\hameshi.sqlite3" >nul
set "HAMESHI_DB_PATH=%~dp0data\hameshi.sqlite3"
set "HAMESHI_SECRET_KEY=__KEY__"
set "HAMESHI_DEBUG=0"
set "HAMESHI_OFFLINE=1"
set "HAMESHI_ALLOWED_HOSTS=127.0.0.1,localhost"
set "HAMESHI_SECURE_COOKIES=0"
if not exist "%~dp0runtime\python.exe" goto no_python
if not exist "%~dp0app\wait_for_server.py" goto no_python
if not exist "%~dp0Hameshi.lnk" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0mklnk.ps1" -Dir "%HERE2%" >> "%LOG%" 2>&1

echo   Checking if Hameshi is already running...
"%~dp0runtime\python.exe" "%~dp0app\wait_for_server.py" "%URL%" 2 0.4 >> "%LOG%" 2>&1
if not errorlevel 1 goto already_running

echo   Closing old Hameshi processes if any...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cleanup.ps1" -Port %PORT% -Dir "%HERE2%" >> "%LOG%" 2>&1

echo   Starting Hameshi (a few seconds)...
start "Hameshi server" /min "%~dp0runtime\python.exe" "%~dp0app\manage.py" runserver 127.0.0.1:%PORT% --noreload
"%~dp0runtime\python.exe" "%~dp0app\wait_for_server.py" "%URL%" 60 0.7 >> "%LOG%" 2>&1
if errorlevel 1 goto failed
goto open_window

:already_running
echo   Hameshi is already running.
goto open_window

:open_window
set "APP="
call :find_browser "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
call :find_browser "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
call :find_browser "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"
call :find_browser "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
call :find_browser "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
call :find_browser "%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined APP goto plain_browser
echo   Opening the Hameshi window...
start "" "%APP%" --app=%URL%
echo opened app window with %APP% >> "%LOG%"
goto opened

:plain_browser
echo.
echo   Edge and Chrome were not found, so Hameshi opens in your normal
echo   browser (with the address bar) instead of its own window.
start "" %URL%
echo opened plain browser >> "%LOG%"

:opened
echo.
echo   Hameshi is open. It keeps running in the small window titled
echo   "Hameshi server" - closing that window closes Hameshi.
echo   This window closes itself in a few seconds.
echo.
echo   Details: %LOG%
timeout /t 6 /nobreak >nul
exit /b 0

:failed
echo.
echo   Hameshi did not start.
echo.
echo   Send Instinct this file:
echo   %LOG%
echo.
echo   Common reason: another copy of Hameshi is already open, or
echo   Windows blocked the program.
echo.
echo start FAILED >> "%LOG%"
pause
exit /b 1

:no_python
echo.
echo   The runtime folder or the app folder is missing next to this file.
echo   Keep the whole Hameshi folder together and try again.
echo runtime or app missing >> "%LOG%"
pause
exit /b 1

:find_browser
if defined APP exit /b 0
if exist "%~1" set "APP=%~1"
exit /b 0
