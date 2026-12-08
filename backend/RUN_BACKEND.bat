@echo off
setlocal
cd /d "%~dp0"
title AI Gym Assistant - backend
echo ============================================
echo   AI Gym Assistant - Python backend
echo ============================================

rem 1) Python environment inside this folder (created once)
if not exist ".venv\Scripts\python.exe" (
  echo Creating Python environment, one time only...
  py -3 -m venv .venv 2>nul || python -m venv .venv
  if not exist ".venv\Scripts\python.exe" (
    echo Python was not found. Install Python 3 from python.org, tick "Add to PATH", then run this again.
    pause
    exit /b 1
  )
)
set "PYEXE=%~dp0.venv\Scripts\python.exe"
"%PYEXE%" -c "import pandas, sklearn, joblib" 2>nul
if errorlevel 1 (
  echo Installing pandas, scikit-learn, joblib. One time only, 1-3 minutes...
  "%PYEXE%" -m pip install --quiet --upgrade pip
  "%PYEXE%" -m pip install --quiet -r requirements.txt
)

rem 2) Is another backend already running on port 8000? Then the app would talk to the old one.
"%PYEXE%" -c "import socket,sys; s=socket.socket(); s.settimeout(1); sys.exit(3 if s.connect_ex(('127.0.0.1',8000))==0 else 0)"
if errorlevel 3 (
  echo.
  echo WARNING: another backend is ALREADY running on port 8000, so the app would talk to that old one.
  echo Close its window or double-click Stop_Backend.bat in Project Code, then start this again.
  echo.
  pause
  exit /b 1
)

echo.
echo Backend starts on http://localhost:8000   (keep this window open, Ctrl+C to stop)
echo Check it in the browser: http://localhost:8000/api/health
echo.
"%PYEXE%" server.py
pause
