#!/usr/bin/env sh
set -eu

PORT="${PORT:-8000}"

echo "=================================================="
echo "  SolarX Container Boot (Render 512 MB Tuned)"
echo "=================================================="

# 1. Apply EF Core database migrations to Neon PostgreSQL
if [ -n "${ConnectionStrings__SolarX:-}" ] && [ -x "/app/api/efbundle" ]; then
    echo "[1/3] Applying EF Core migrations to PostgreSQL..."
    /app/api/efbundle --connection "$ConnectionStrings__SolarX"
    echo "      Migrations applied successfully."
else
    echo "[1/3] Skipping efbundle (no ConnectionStrings__SolarX set or bundle absent)."
fi

# 2. Start private Python ML inference service on loopback 127.0.0.1:8001
echo "[2/3] Starting Python AI inference service on 127.0.0.1:8001..."
python -m uvicorn app.main:app \
    --app-dir /app/ai-service \
    --host 127.0.0.1 \
    --port 8001 \
    --workers 1 \
    --no-access-log &
AI_PID=$!

# Wait up to 90 seconds for the 4 .joblib models to finish loading
READY=0
for _ in $(seq 1 90); do
    if curl -fsS http://127.0.0.1:8001/health >/dev/null 2>&1; then
        READY=1
        break
    fi
    if ! kill -0 "$AI_PID" 2>/dev/null; then
        echo "ERROR: Python AI service exited unexpectedly during startup."
        exit 1
    fi
    sleep 1
done

if [ "$READY" -ne 1 ]; then
    echo "ERROR: Python AI service failed to respond on 127.0.0.1:8001/health within 90s."
    exit 1
fi
echo "      Python AI service is healthy."

# 3. Launch ASP.NET Core 10 public API on 0.0.0.0:$PORT
echo "[3/3] Starting SolarX ASP.NET Core 10 API on 0.0.0.0:${PORT}..."
export ASPNETCORE_URLS="http://0.0.0.0:${PORT}"
cd /app
exec dotnet /app/api/SolarX.Api.dll
