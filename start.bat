@echo off
setlocal
title Studio Launcher
cd /d "%~dp0"
if exist "release\Studio-Ultimate-Portable-10.0.0.exe" (
  start "" "release\Studio-Ultimate-Portable-10.0.0.exe"
  exit /b 0
)

echo.
echo   STUDIO LAUNCHER
echo   ---------------
echo.

rem --- 1. Node.js -------------------------------------------------------
where node >nul 2>nul
if not errorlevel 1 goto have_node
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if not errorlevel 1 goto have_node

echo [1/3] Node.js est introuvable. Tentative d'installation automatique...
where winget >nul 2>nul
if errorlevel 1 goto no_node
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul
if not errorlevel 1 goto have_node

:no_node
echo.
echo Node.js LTS (22 ou plus recent) est necessaire.
echo Installez-le depuis https://nodejs.org puis relancez start.bat.
echo.
pause
exit /b 1

:have_node
for /f "delims=" %%v in ('node -v') do set NODEVER=%%v
echo [1/3] Node.js %NODEVER% detecte.

rem --- 2. Interface -----------------------------------------------------
if exist "dist\index.html" goto have_ui
echo [2/3] Construction de l'interface (premiere fois uniquement)...
call npm ci --no-audit --no-fund
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail
goto ui_done
:have_ui
echo [2/3] Interface deja construite.
:ui_done

rem --- 3. Electron ------------------------------------------------------
if exist "desktop\node_modules\electron\dist\electron.exe" if exist "desktop\node_modules\yauzl\index.js" goto have_electron
echo [3/3] Installation d'Electron (premiere fois uniquement, environ 100 Mo)...
pushd desktop
call npm ci --no-audit --no-fund
set ERR=%errorlevel%
if not "%ERR%"=="0" goto electron_install_done
if not exist "node_modules\electron\dist\electron.exe" node "node_modules\electron\install.js"
set ERR=%errorlevel%
:electron_install_done
popd
if not "%ERR%"=="0" goto fail
goto electron_done
:have_electron
echo [3/3] Electron deja installe.
:electron_done

echo.
echo Lancement...
pushd desktop
start "" /wait "node_modules\electron\dist\electron.exe" .
set ERR=%errorlevel%
popd
if not "%ERR%"=="0" goto fail
exit /b 0

:fail
echo.
echo Une erreur est survenue pendant l'installation des dependances.
echo Verifiez votre connexion internet puis relancez start.bat.
echo.
pause
exit /b 1
