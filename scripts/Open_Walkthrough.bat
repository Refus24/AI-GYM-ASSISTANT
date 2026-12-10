@echo off
title AI Gym Assistant - walkthrough notebook
cd /d "%~dp0..\ml"
rem Reuse the backend's Python environment (already has pandas, scikit-learn, joblib) if it exists
set "PY=%~dp0..\backend\.venv\Scripts\python.exe"
if not exist "%PY%" (
  if not exist ".venv\Scripts\python.exe" (
    echo Creating Python environment, one time only...
    py -3 -m venv .venv 2>nul || python -m venv .venv
  )
  set "PY=%~dp0..\ml\.venv\Scripts\python.exe"
)
"%PY%" -c "import notebook, pandas, sklearn, matplotlib, joblib" 2>nul
if errorlevel 1 (
  echo Installing the notebook packages, one time only, 1-3 minutes...
  "%PY%" -m pip install --quiet notebook pandas scikit-learn matplotlib joblib
)
echo.
echo A browser tab opens. Click Run, then Run All Cells.
echo Start Start_Backend.bat first if you also want the last step (live backend call) to work.
"%PY%" -m notebook AI_Gym_Walkthrough.ipynb
pause
