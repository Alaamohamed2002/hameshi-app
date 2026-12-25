@echo off
setlocal
cd /d "%~dp0"
title Hameshi - online
set "URL=https://hameshi.pythonanywhere.com/new/"
set "APP="
call :try "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
call :try "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
call :try "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"
call :try "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
call :try "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
call :try "%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined APP goto plain
start "" "%APP%" --app=%URL%
exit /b 0

:plain
start "" %URL%
exit /b 0

:try
if defined APP exit /b 0
if exist "%~1" set "APP=%~1"
exit /b 0
