@echo off
cd /d "%~dp0"
title Bidoof Buddy

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Bidoof needs it to run.
  echo.
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Please install the LTS version from https://nodejs.org then run this again.
    pause
    exit /b 1
  )
  echo Installing Node.js LTS with winget. Accept any prompts...
  winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
  echo.
  echo Done. CLOSE this window and double-click start.bat again so Windows picks up Node.
  pause
  exit /b 0
)

if not exist node_modules\discord.js (
  echo Installing Bidoof's dependencies, one to two minutes...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo npm install failed. Screenshot this window and send it to me.
    pause
    exit /b 1
  )
)

if not exist "node_modules\electron\path.txt" (
  echo Electron's program file is missing, downloading it now...
  call node node_modules\electron\install.js
  if not exist "node_modules\electron\path.txt" (
    echo.
    echo Electron still did not install. Windows Security may be blocking it: check Protection history.
    echo Screenshot this window and send it to me.
    pause
    exit /b 1
  )
)

echo Starting Bidoof... you can minimize this window.
call npm start > bidoof-run.log 2>&1
if errorlevel 1 (
  echo.
  echo Bidoof crashed. Log saved to bidoof-run.log, last lines:
  echo ------------------------------------------------------
  powershell -NoProfile -Command "Get-Content bidoof-run.log -Tail 25"
  echo ------------------------------------------------------
  pause
)
