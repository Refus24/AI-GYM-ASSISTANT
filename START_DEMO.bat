@echo off
title AI Gym Assistant - start everything
cd /d "%~dp0"
echo ============================================================
echo   AI GYM ASSISTANT - starting the backend and the app
echo ============================================================
echo 1/4  Stopping old copies (port 8000 backend, port 8081 app)...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8000 .*LISTENING" /c:":8081 .*LISTENING"') do taskkill /PID %%p /F >nul 2>&1
timeout /t 2 >nul
echo 2/4  Starting the backend (AI) in its own window...
start "AI Gym Assistant - BACKEND (AI)" /D "%~dp0backend" cmd /k RUN_BACKEND.bat
timeout /t 8 >nul
echo 3/4  Starting the app in its own window (Chrome opens by itself)...
start "AI Gym Assistant - APP" /D "%~dp0app" cmd /k RUN_APP.bat
timeout /t 20 >nul
echo 4/4  Opening the backend check page...
start "" "http://localhost:8000/api/health"
echo.
echo DONE. You now have:
echo   - window "BACKEND (AI)"  : prints every AI decision (keep it open)
echo   - window "APP"           : runs the app (keep it open)
echo   - Chrome tab localhost:8000/api/health : must say "real-data coach ... loaded"
echo   - Chrome tab localhost:8081            : the app
echo Everything runs on THIS laptop (localhost = this computer). No internet hosting.
echo To stop everything: STOP_ALL.bat
pause
