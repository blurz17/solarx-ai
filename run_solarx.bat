@echo off
setlocal
cd /d "%~dp0"

echo ==================================================
echo   SolarX - Starting AI, .NET API and Frontend
echo ==================================================
echo.

echo [1/3] Python inference service on http://127.0.0.1:8001 ...
start "SolarX AI (Python)" /D "%~dp0" cmd /k "set OPENBLAS_NUM_THREADS=1 && set OMP_NUM_THREADS=1 && python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001"

echo [2/3] ASP.NET Core API on http://127.0.0.1:8000 ...
start "SolarX API (.NET)" /D "%~dp0" cmd /k "dotnet watch --project src\SolarX.Api run"

echo [3/3] React frontend on http://localhost:5173 ...
start "SolarX Frontend" /D "%~dp0frontend" cmd /k "npm.cmd run dev"

echo.
echo Waiting a few seconds for the servers to start...
timeout /t 8 /nobreak >nul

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
