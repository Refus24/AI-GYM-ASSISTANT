@echo off
rem Lets a phone on the same Wi-Fi / hotspot reach the app (8090) and the backend (8000).
rem Right-click this file and choose "Run as administrator". Only needed once.
net session >nul 2>&1
if errorlevel 1 (
  echo Please right-click this file and choose "Run as administrator".
  pause
  exit /b
)
netsh advfirewall firewall delete rule name="AI Gym Assistant (phone)" >nul 2>&1
netsh advfirewall firewall add rule name="AI Gym Assistant (phone)" dir=in action=allow protocol=TCP localport=8000,8081,8090 profile=any
echo Done. Phones on the same network can now reach the app and the backend.
pause
