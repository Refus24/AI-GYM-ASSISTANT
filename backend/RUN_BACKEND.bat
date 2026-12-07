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

rem 2) Trained model (already included; retrain only if it is missing)
if not exist "model\gym_next_action_model.joblib" (
  echo No trained model found. Training it now from ..\ml ...
  pushd "%~dp0..\ml"
  if not exist "data\session_logs.csv" "%PYEXE%" generate_data.py
  "%PYEXE%" train_model.py
  popd
  if not exist model mkdir model
  copy /y "%~dp0..\ml\training_output\gym_next_action_model.joblib" "model\" >nul
)

echo.
echo Backend starts on http://localhost:8000   (keep this window open, Ctrl+C to stop)
echo Check it in the browser: http://localhost:8000/api/health
echo.
"%PYEXE%" server.py
pause
