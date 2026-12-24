@echo off
setlocal
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
  python -m venv .venv
  if errorlevel 1 goto fail
)
if not exist .venv\energy-installed (
  .venv\Scripts\python.exe -m pip install -r requirements.txt
  if errorlevel 1 goto fail
  type nul > .venv\energy-installed
)
echo Open http://127.0.0.1:8000 after startup. Press Ctrl+C to stop.
.venv\Scripts\python.exe app.py
if not errorlevel 1 exit /b 0
:fail
echo Check Python 3.11+ and network access. See README.md.
pause
exit /b 1
