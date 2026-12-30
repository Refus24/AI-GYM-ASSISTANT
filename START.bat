@echo off
title AI Gym Assistant
cd /d "%~dp0"
where py >nul 2>nul && (set "PYTHON=py -3") || (set "PYTHON=python")
%PYTHON% --version >nul 2>nul || (echo Python is missing. Install it from https://python.org, then try again.& pause & exit /b 1)
where npm >nul 2>nul || (echo Node.js is missing. Install the LTS version from https://nodejs.org, then try again.& pause & exit /b 1)
%PYTHON% run.py open
echo.
echo The app has stopped.
pause
