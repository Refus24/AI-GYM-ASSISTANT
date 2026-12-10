@echo off
rem Stops every program that is listening on port 8000 (old or new AI Gym backends).
echo Stopping anything that runs on port 8000...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8000 .*LISTENING"') do (
  echo   stopping process %%p
  taskkill /PID %%p /F >nul 2>&1
)
echo Done. Now start Start_Backend.bat again.
timeout /t 4 >nul
