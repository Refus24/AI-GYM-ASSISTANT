@echo off
title AI Gym Assistant - phone QR
cd /d "%~dp0app"
if not exist node_modules\expo\package.json (
  echo The app packages are not installed yet. Run app\RUN_APP.bat once first.
  pause
  exit /b
)
echo Scan the QR code with Expo Go. Phone and PC must be on the same Wi-Fi.
echo In the app: Profile, Server: type http://YOUR-PC-IP:8000 (run ipconfig to see the IP).
call npx expo start --lan --port 8090
pause
