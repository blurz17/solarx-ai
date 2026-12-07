# Start SolarX AI (Python, port 8001), ASP.NET Core API (port 8000) and frontend (port 5173)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = "python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001"

Write-Host "Starting Python inference service on http://127.0.0.1:8001 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:OPENBLAS_NUM_THREADS='1'; `$env:OMP_NUM_THREADS='1'; $python"

Write-Host "Starting ASP.NET Core API on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; dotnet watch --project src\SolarX.Api run"

Write-Host "Starting React Vite Frontend on http://localhost:5173 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm.cmd run dev"

Write-Host "Done! Open http://localhost:5173 in your browser." -ForegroundColor Green
