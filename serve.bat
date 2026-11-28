@echo off
cd /d "%~dp0"
set PORT=8765
set URL=http://127.0.0.1:%PORT%/

echo.
echo  UCO Home Loan forms — local server
echo  Open: %URL%
echo  Press Ctrl+C to stop.
echo.

start "" "%URL%"
python -m http.server %PORT%
pause
