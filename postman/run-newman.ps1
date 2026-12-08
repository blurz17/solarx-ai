# Run the SolarX Postman smoke tests with Newman.
# The stack must already be running (run_solarx.bat or start_local.ps1).
param(
    [string]$BaseUrl = 'http://127.0.0.1:8000',
    [string]$Algorithm = 'gradient-boosting'
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path

if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    Write-Host 'ERROR: npx.cmd was not found. Install Node.js, then run this script again.' -ForegroundColor Red
    exit 1
}

Write-Host "Running SolarX Postman smoke tests against $BaseUrl ..." -ForegroundColor Cyan

npx.cmd --yes newman run (Join-Path $here 'SolarX.postman_collection.json') `
    -e (Join-Path $here 'SolarX.postman_environment.json') `
    --env-var "baseUrl=$BaseUrl" `
    --env-var "algorithm=$Algorithm" `
    --timeout-request 60000 `
    --reporters cli

exit $LASTEXITCODE
