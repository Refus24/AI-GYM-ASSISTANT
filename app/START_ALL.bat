@echo off
start "Backend" cmd /k "%~dp0backend\RUN_BACKEND.bat"
call "%~dp0RUN_APP.bat"
