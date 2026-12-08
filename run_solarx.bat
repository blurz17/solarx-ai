@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   SolarX - Starting AI, .NET API and Frontend
echo ==================================================
echo.

echo [1/3] Python inference service on http://127.0.0.1:8001 ...
start "SolarX AI (Python)" /D "%~dp0" cmd /k "set OPENBLAS_NUM_THREADS=1 && set OMP_NUM_THREADS=1 && python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001"

echo Waiting for the Python service to become healthy ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(120); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8001/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo.
    echo ERROR: the Python inference service did not answer on http://127.0.0.1:8001/health.
    echo Check the Python service window for the traceback, then run this launcher again.
    echo.
    pause
    exit /b 1
)
echo Python service is healthy.

echo [2/3] ASP.NET Core API on http://127.0.0.1:8000 ...
start "SolarX API (.NET)" /D "%~dp0" cmd /k "dotnet watch --project src\SolarX.Api run"

echo [3/3] React frontend on http://localhost:5173 ...
start "SolarX Frontend" /D "%~dp0frontend" cmd /k "npm.cmd run dev"

echo Waiting for the .NET API to report ready ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddSeconds(300); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/health/ready' -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200) { exit 0 } } catch { }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
    echo.
    echo ERROR: the .NET API did not report ready on http://127.0.0.1:8000/health/ready.
    echo Check the .NET API window for build errors.
    echo.
    pause
    exit /b 1
)
echo .NET API is ready.

echo.
echo Opening http://localhost:5173
start "" http://localhost:5173

echo.
echo Done. Three windows were opened:
echo   - "SolarX AI (Python)"  (keep this window open)
echo   - "SolarX API (.NET)"   (keep this window open)
echo   - "SolarX Frontend"     (keep this window open)
echo.
echo To stop the app, close all three windows or press Ctrl+C in each.
echo.
echo This launcher window will close automatically.
timeout /t 5 /nobreak >nul
