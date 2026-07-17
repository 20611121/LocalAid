@echo off
title LocalAid - Full Stack
cd /d "%~dp0"

echo ============================================
echo   LocalAid - API + Admin + Mobile
echo ============================================
echo.

:: Check Node.js
where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js not found. Install Node.js 20+.
    pause
    exit /b 1
)

:: Kill ALL existing processes on our ports (loop until clear)
echo [1/4] Cleaning ports...
:killLoop4000
netstat -ano | findstr ":4000 " | findstr "LISTENING" >nul 2>&1
if %ERRORLEVEL% equ 0 (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4000 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
    goto killLoop4000
)
:killLoop5173
netstat -ano | findstr ":5173 " | findstr "LISTENING" >nul 2>&1
if %ERRORLEVEL% equ 0 (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
    goto killLoop5173
)
:killLoop8082
netstat -ano | findstr ":8082 " | findstr "LISTENING" >nul 2>&1
if %ERRORLEVEL% equ 0 (
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8082 " ^| findstr "LISTENING"') do taskkill /PID %%a /F >nul 2>&1
    goto killLoop8082
)
:: Also kill any lingering Metro bundler processes
taskkill /FI "IMAGENAME eq node.exe" /FI "WINDOWTITLE eq *expo*" /F >nul 2>&1
taskkill /FI "IMAGENAME eq node.exe" /FI "WINDOWTITLE eq *metro*" /F >nul 2>&1
timeout /t 3 /nobreak >nul
echo   Ports cleared.

:: Build API server if needed
echo [2/4] API server...
cd /d "%~dp0artifacts\api-server"
if not exist "dist\index.mjs" (
    node build.mjs
    if %ERRORLEVEL% neq 0 (
        echo [ERROR] API build failed!
        pause
        exit /b 1
    )
) else (
    echo   Build up to date.
)

:: Start API server
start "LocalAid-API" /MIN node --env-file=.env --enable-source-maps dist\index.mjs

:: Start Admin Portal
echo [3/4] Admin portal...
cd /d "%~dp0artifacts\mockup-sandbox"
start "LocalAid-Admin" /MIN cmd /c "npx vite dev --host 0.0.0.0 --port 5173 --strictPort"

:: Wait for API
echo [4/4] Waiting for API...
set /a waitCount=0
:waitLoop
if %waitCount% geq 20 goto waitDone
curl -s http://localhost:4000/api/healthz >nul 2>&1
if %ERRORLEVEL% equ 0 goto waitDone
set /a waitCount+=1
timeout /t 1 /nobreak >nul
goto waitLoop
:waitDone

echo.
echo   API:    http://localhost:4000
echo   Admin:  http://localhost:5173/dashboard
echo.

start http://localhost:5173/dashboard

:: Start Expo in foreground - ALWAYS port 8082, non-interactive
echo ============================================
echo   Expo - scan QR with Expo Go (port 8082)
echo ============================================
cd /d "%~dp0artifacts\mobile"
npx expo start --host lan --port 8082 --non-interactive

:: Cleanup on exit
echo.
taskkill /FI "WINDOWTITLE eq LocalAid-API" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq LocalAid-Admin" /F >nul 2>&1
echo Services stopped.
