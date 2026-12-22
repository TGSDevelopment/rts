@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22 with npm, then run Play.cmd again.
 pause
 exit /b 1
)
if not exist "node_modules\.bin\tsc.cmd" (
 call npm ci
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
echo Blackwake
echo Open http://localhost:3000 in your browser after the game starts.
choice /c SH /m "Solo on this PC [S] or Host on a trusted private network [H]"
if errorlevel 2 (
 call npm run host
) else (
 call npm start
)
pause
