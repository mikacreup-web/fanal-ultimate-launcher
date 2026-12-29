@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est requis. Installez-le depuis https://nodejs.org
  pause
  exit /b 1
)
call npm install --no-audit --no-fund
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
echo.
echo Interface reconstruite dans dist\index.html
pause
exit /b 0
:fail
echo Echec de la construction.
pause
exit /b 1
