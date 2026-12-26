@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 or newer.
 pause
 exit /b 1
)
if not exist .env copy /Y .env.example .env >nul
node --env-file=.env setup.js
if errorlevel 1 (
 pause
 exit /b 1
)
echo Open the address printed below in Chrome. Keep this window open.
node --env-file=.env server.js
pause
