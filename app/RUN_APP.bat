@echo off
setlocal
cd /d "%~dp0"
title AI Gym Assistant - run
echo ============================================
echo   AI Gym Assistant - installs and starts
echo ============================================

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Installing Node LTS with winget...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo.
  echo Node installed. CLOSE this window and double-click RUN_APP.bat again.
  pause
  exit /b
)

echo Node found:
node -v

if exist node_modules\expo\package.json (
  echo Packages already installed.
) else (
  echo Old/broken node_modules found, removing it...
  if exist node_modules rmdir /s /q node_modules
  if exist package-lock.json del /q package-lock.json
  echo Installing packages. This takes 2-5 minutes, wait...
  call npm install --no-audit --no-fund
  if errorlevel 1 ( echo npm install FAILED. Send me a screenshot of this window. & pause & exit /b )
)

if not exist node_modules\react-native-web\package.json (
  echo Adding web support so you can test in the browser...
  call npx expo install react-dom react-native-web @expo/metro-runtime @react-native-async-storage/async-storage
)

if not exist node_modules\@react-native-async-storage\async-storage\package.json (
  echo Adding storage package...
  call npx expo install @react-native-async-storage/async-storage
)

echo.
echo Starting. A browser tab opens with the app (web test).
echo On your phone: open Expo Go and scan the QR code (phone and PC on same Wi-Fi).
echo Press Ctrl+C in this window to stop.
echo.
call npx expo start --web --clear
pause
