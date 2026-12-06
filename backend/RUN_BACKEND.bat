@echo off
setlocal
cd /d "%~dp0"
title AI Gym Assistant - backend
echo ============================================
echo   AI Gym Assistant - Python backend
echo ============================================
set PYEXE=
if exist "%USERPROFILE%\Desktop\AI_Gym_Assistant_Live_Proof\.venv\Scripts\python.exe" set PYEXE=%USERPROFILE%\Desktop\AI_Gym_Assistant_Live_Proof\.venv\Scripts\python.exe
if "%PYEXE%"=="" (
  if not exist .venv\Scripts\python.exe (
    echo Creating Python environment...
    py -3 -m venv .venv 2>nul || python -m venv .venv
    call .venv\Scripts\python.exe -m pip install --quiet --upgrade pip
    call .venv\Scripts\python.exe -m pip install --quiet pandas scikit-learn joblib
  )
  set PYEXE=%~dp0.venv\Scripts\python.exe
)
echo Using %PYEXE%
if not exist "model\gym_next_action_model.joblib" (
  if not exist "%USERPROFILE%\Desktop\AI_Gym_Assistant_Live_Proof\training_output\gym_next_action_model.joblib" (
    echo No trained model yet. Training it now from AI_Gym_Assistant_Live_Proof ...
    pushd "%USERPROFILE%\Desktop\AI_Gym_Assistant_Live_Proof"
    "%PYEXE%" train_model.py
    popd
  )
)
echo.
echo Backend starts on http://localhost:8000   (Ctrl+C to stop)
"%PYEXE%" server.py
pause
