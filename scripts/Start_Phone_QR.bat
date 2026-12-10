@echo off
title AI Gym Assistant - phone (Expo Go)
cd /d "%~dp0..\app"
if not exist node_modules\expo\package.json (
  echo The app packages are not installed yet. Run app\RUN_APP.bat once first.
  pause
  exit /b
)
echo ============================================================
echo  PHONE TEST WITH EXPO GO
echo  1. Start_Backend.bat must be running.
echo  2. Phone and PC on the SAME network. University Wi-Fi often blocks this:
echo     turn on the hotspot on your phone and connect the PC to it.
echo  3. First time only: right-click Allow_Phone_Firewall.bat - Run as administrator.
echo  4. Update Expo Go on the phone, then scan the QR code below.
echo  The app finds the backend on this PC by itself (Profile shows a green dot).
echo ============================================================
call npx expo start --lan --port 8090
pause
