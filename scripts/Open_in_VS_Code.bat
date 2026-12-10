@echo off
rem Opens the whole project in VS Code.
cd /d "%~dp0.."
where code >nul 2>nul
if errorlevel 1 (
  echo VS Code was not found in PATH. Open VS Code, then File - Open Folder - choose this "Project Code" folder.
  pause
  exit /b
)
start "" code "%~dp0.."
