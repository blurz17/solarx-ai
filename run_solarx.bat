@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   SolarX - Python + .NET API + Angular dev server
echo ==================================================
echo.

:: ---- 0. Prerequisites ----
where py >nul 2>&1 || (
    echo ERROR: py launcher not found - install Python 3.13 from python.org.
    pause
    exit /b 1
)
py -3.13 -c "import uvicorn" >nul 2>&1 || (
    echo ERROR: ai-service dependencies missing. Run:
    echo   py -3.13 -m pip install -r ai-service\requirements.txt
    pause
    exit /b 1
)
where dotnet >nul 2>&1 || (
    echo ERROR: dotnet not found on PATH. Install the .NET 10 SDK, then open a NEW terminal and retry.
    pause
    exit /b 1
)
where node >nul 2>&1 || (
    echo ERROR: node not found on PATH. Install Node LTS, then open a NEW terminal and retry.
    pause
    exit /b 1
)
if not exist "frontend-ng\node_modules" (
    echo [0/4] Installing Angular dependencies ^(first run^) ...
    pushd frontend-ng
    call npm install || (popd & echo ERROR: npm install failed. & pause & exit /b 1)
    popd
)

:: ---- 1. Python inference service ----
echo [1/4] Python inference service on http://127.0.0.1:8001 ...
start "SolarX AI (Python)" /D "%~dp0" cmd /k "set OPENBLAS_NUM_THREADS=1 && set OMP_NUM_THREADS=1 && py -3.13 -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001"

echo Waiting for the Python service to become healthy ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(120); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8001/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo.
    echo ERROR: the Python inference service did not answer on http://127.0.0.1:8001/health.
    echo Check the "SolarX AI (Python)" window for a traceback, then run this launcher again.
    echo.
    pause
    exit /b 1
)
echo Python service is healthy.

:: ---- 2. .NET API ----
echo [2/4] ASP.NET Core API on http://127.0.0.1:8000 ...
start "SolarX API (.NET)" /D "%~dp0" cmd /k "dotnet run --project src\SolarX.Api"

echo Waiting for the .NET API to report ready ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(300); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/health/ready' -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200) { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo.
    echo ERROR: the .NET API did not report ready on http://127.0.0.1:8000/health/ready.
    echo Check the "SolarX API (.NET)" window for build errors.
    echo Make sure PostgreSQL 16 is running ^(service postgresql-x64-16^).
    echo.
    pause
    exit /b 1
)
echo .NET API is ready.

:: ---- 3. Angular dev server ----
echo [3/4] Angular dev server on http://localhost:4200 ...
start "SolarX Angular" /D "%~dp0frontend-ng" cmd /k "ng serve --port 4200 -o"

echo Waiting for the Angular dev server ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(180); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4200' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo.
    echo ERROR: the Angular dev server did not answer on http://127.0.0.1:4200.
    echo Check the "SolarX Angular" window for compile errors.
    echo.
    pause
    exit /b 1
)
echo Angular dev server is up.

:: ---- 4. Cloudflare tunnel (optional) ----
echo [4/4] Cloudflare tunnel (optional) ...
where cloudflared >nul 2>&1
if errorlevel 1 (
    echo Skipping the tunnel - cloudflared is not installed. Local URLs only.
) else (
    start "SolarX Tunnel (Cloudflare)" /D "%~dp0" cmd /k "cloudflared tunnel --url http://127.0.0.1:8000"
    echo Tunnel window opened - the trycloudflare.com URL prints in that window.
)

echo.
echo Done. Windows opened:
echo   "SolarX AI (Python)"   - http://127.0.0.1:8001  (keep open)
echo   "SolarX API (.NET)"    - http://127.0.0.1:8000  (keep open)
echo   "SolarX Angular"       - http://localhost:4200  (keep open)
echo   "SolarX Tunnel (Cloudflare)" - public API URL (if installed)
echo.
echo App:       http://localhost:4200
echo API health: http://127.0.0.1:8000/health/ready
echo.
echo To stop: close the service windows (or press Ctrl+C in each).
echo.
echo This launcher window will close automatically.
timeout /t 5 /nobreak >nul
endlocal
