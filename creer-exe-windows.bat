@echo off
setlocal
cd /d "%~dp0"
title Studio Ultimate - Creation des executables
where node >nul 2>nul
if errorlevel 1 (
 echo Installez Node.js LTS depuis nodejs.org puis relancez.
 pause
 exit /b 1
)
if not exist "dist\index.html" (
 call npm ci --no-audit --no-fund
 if errorlevel 1 goto fail
 call npm run build
 if errorlevel 1 goto fail
)
node packaging\prepare-windows.cjs
if errorlevel 1 goto fail
pushd release-stage
call npm install --omit=dev --ignore-scripts --no-audit --no-fund
if errorlevel 1 goto fail_stage
call npx --yes --package=electron-builder@25.1.8 electron-builder --win nsis portable --x64
if errorlevel 1 goto fail_stage
popd
echo.
echo Les executables se trouvent dans le dossier release.
echo Partagez le Setup.exe ou le Portable.exe, jamais votre dossier de donnees.
explorer "%CD%\release"
pause
exit /b 0
:fail_stage
popd
:fail
echo.
echo Creation impossible. Consultez le message ci-dessus et verifiez votre connexion.
pause
exit /b 1
