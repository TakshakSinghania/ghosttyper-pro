@echo off
title GhostTyper Pro - Stealth Human-Like Code Auto-Typer
color 0b

echo ======================================================================
echo                GHOSTTYPER PRO - CODE AUTO-TYPER                      
echo       Zero-Clipboard Keyboard Injection ^| Proctor-Proof Safe         
echo ======================================================================
echo.

:: Check Node.js
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

:: Check Node modules
if not exist "node_modules\" (
    echo [1/3] Installing dependencies...
    call npm install
) else (
    echo [1/3] Dependencies verified.
)

:: Check and Compile Engine if needed
if not exist "engine\AutoTyperEngine.exe" (
    echo [2/3] Compiling native C# AutoTyperEngine...
    call "engine\build.bat"
) else (
    echo [2/3] Native C# AutoTyperEngine verified.
)

:: Launch browser after short delay
echo [3/3] Launching GhostTyper Web Dashboard...
start "" "http://localhost:5050"

echo.
echo ======================================================================
echo Server is starting on http://localhost:5050
echo Global Hotkeys:
echo   [F8]  - Start / Pause / Resume
echo   [ESC] - Emergency Stop
echo ======================================================================
echo.

node server.js
pause
