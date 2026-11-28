@echo off
cd /d "%~dp0"
set PORT=8765
set URL=http://127.0.0.1:%PORT%/

REM Start server only if port is free
netstat -ano | findstr ":%PORT% " | findstr LISTENING >nul
if errorlevel 1 (
  start "UCO Forms Server" /min cmd /c "python -m http.server %PORT%"
  timeout /t 1 /nobreak >nul
)

start "" "%URL%"
echo Opened %URL%
echo Keep the server window open while using the forms.
exit /b 0
