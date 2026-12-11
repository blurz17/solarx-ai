# Start SolarX AI (Python, port 8001), ASP.NET Core API (port 8000) and frontend (port 5173).
# Each stage is gated on health, so the browser only opens once the stack is ready.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = "python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001"

function Wait-ForUrl {
    param(
        [Parameter(Mandatory = $true)][string]$Url,
        [Parameter(Mandatory = $true)][int]$TimeoutSeconds,
        [Parameter(Mandatory = $true)][string]$Label
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -eq 200) {
                return $true
            }
        }
        catch {
            # Service is still starting.
        }

        Start-Sleep -Milliseconds 500
    }

    Write-Host "ERROR: $Label did not become ready at $Url within $TimeoutSeconds seconds." -ForegroundColor Red
    return $false
}

Write-Host "Starting Python inference service on http://127.0.0.1:8001 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; `$env:OPENBLAS_NUM_THREADS='1'; `$env:OMP_NUM_THREADS='1'; $python"

Write-Host "Waiting for the Python service to become healthy ..." -ForegroundColor Cyan
if (-not (Wait-ForUrl -Url 'http://127.0.0.1:8001/health' -TimeoutSeconds 120 -Label 'Python inference service')) {
    exit 1
}

Write-Host "Starting ASP.NET Core API on http://127.0.0.1:8000 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; dotnet watch --project src\SolarX.Api run"

Write-Host "Starting React Vite Frontend on http://localhost:5173 ..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm.cmd run dev"

Write-Host "Waiting for the .NET API to report ready ..." -ForegroundColor Green
if (-not (Wait-ForUrl -Url 'http://127.0.0.1:8000/health/ready' -TimeoutSeconds 300 -Label '.NET API')) {
    exit 1
}

Write-Host "Done! Open http://localhost:5173 in your browser." -ForegroundColor Green
