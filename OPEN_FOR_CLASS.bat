@echo off
rem Opens everything I show in class.
cd /d "%~dp0"
start "" "%USERPROFILE%\Desktop\AI Gym Assistant - Simple Presentation.pptx"
call code -r . backend\server.py ml\real_data\SOURCES.md ml\real_data\train_real_coach.py ml\real_data\output\training_log.txt ml\real_data\output\real_sets.csv
start "" http://localhost:8000/api/health
start "" http://localhost:8081
