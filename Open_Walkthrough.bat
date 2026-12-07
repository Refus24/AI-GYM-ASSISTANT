@echo off
title AI Gym - walkthrough notebook
cd /d "%~dp0ml"
if not exist ".venv\Scripts\python.exe" (
  echo Creating Python environment, one time only...
  python -m venv .venv
)
call .venv\Scripts\activate
python -c "import notebook, pandas, sklearn, matplotlib, joblib" 2>nul
if errorlevel 1 (
  echo Installing packages, one time only, 1-3 minutes...
  python -m pip install --upgrade pip
  pip install notebook pandas scikit-learn matplotlib joblib
)
echo.
echo A browser tab opens. Click Run > Run All Cells, or press Shift+Enter on each cell.
jupyter notebook AI_Gym_Walkthrough.ipynb
pause
