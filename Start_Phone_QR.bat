@echo off
title AI Gym - phone QR
cd /d "%~dp0app"
echo Scan the QR code with Expo Go (same Wi-Fi as this PC).
call npx expo start --lan --port 8090
pause
