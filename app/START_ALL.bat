@echo off
rem Backend in its own window, then the app
start "AI Gym Assistant - backend" cmd /k ""%~dp0..\backend\RUN_BACKEND.bat""
call "%~dp0RUN_APP.bat"
