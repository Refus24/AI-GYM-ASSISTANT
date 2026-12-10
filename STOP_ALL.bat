@echo off
title AI Gym Assistant - stop everything
echo Stopping the backend (port 8000) and the app (port 8081)...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8000 .*LISTENING" /c:":8081 .*LISTENING"') do taskkill /PID %%p /F >nul 2>&1
echo Done.
timeout /t 3 >nul
