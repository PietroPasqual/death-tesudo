@echo off
setlocal DisableDelayedExpansion
title 1984.net - Cliente do Discord
pushd "%~dp0" || exit /b 1
set "PYTHONUTF8=1"
set "panel_python=python"
if exist ".venv\Scripts\python.exe" set "panel_python=.venv\Scripts\python.exe"
"%panel_python%" desktop.py %*
set "panel_exit=%errorlevel%"
if not "%panel_exit%"=="0" (
    echo.
    echo Confira a mensagem de erro do cliente.
    echo Instale as dependencias com: "%panel_python%" -m pip install -r requirements-desktop.txt
    pause
)
popd
exit /b %panel_exit%
