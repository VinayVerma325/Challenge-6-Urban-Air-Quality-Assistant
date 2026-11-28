@echo off
setlocal
cd /d "%~dp0"
start "" http://localhost:8000
python -m http.server 8000 --bind 127.0.0.1
if errorlevel 1 (
  echo.
  echo Could not start the local server. Check that Python is installed and port 8000 is available.
  pause
)
