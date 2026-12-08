# v1 ↔ v2 parity harness

`parity.py` calls the legacy Python API (`/api/*`) and the ASP.NET Core API
(`/api/v2/*`) over HTTP, projects both responses into one canonical shape, and
fails if any semantic value differs. It exists to prove the migration before the
legacy routes are removed.

```
tests/parity/
├── parity.py     # fetches, normalises, compares, exits 0/1
└── README.md
```

## Prerequisites

Both APIs must be running and able to reach the Python models:

| Side | Default | Started with |
|---|---|---|
| v1 | `http://127.0.0.1:8001` | `python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001` |
| v2 | `http://127.0.0.1:8000` | `dotnet run --project src/SolarX.Api` |

The demo-audit comparison reads `data/processed/test.csv` and uploads
`tests/golden/fixtures/sample-audit.csv`, so run from the repository root.

## Run

```powershell
# v1 on 8001, v2 on 8000
python tests/parity/parity.py

# custom ports
python tests/parity/parity.py --v1-base http://127.0.0.1:8001 --v2-base http://127.0.0.1:8003
```

Exit code `0` means every compared value matched. Exit code `1` prints one
`path: expected != actual` line per difference.

## What is compared

| Capability | v1 source | v2 source | Compared |
|---|---|---|---|
| `predict` | `POST /api/predict` | `POST /api/v2/predictions` | algorithm id, per-inverter, station total, inverter count, all four model values, derived features |
| `loss-check` | `POST /api/loss-check` | `POST /api/v2/loss-assessments` | actual/expected/loss, percentage, ratio, status code, diagnosis, recommendation |
| `demo-audit` | `GET /api/demo-audit` | `GET /api/v2/audits/demo` | available plants, summary, 44 inverters, 5 daily rows |
| `demo-audit-plant` | `GET /api/demo-audit?plant_id=4136001` | `GET /api/v2/audits/demo?plantId=4136001` | same projection after the plant filter; proves `availablePlants` narrows to the filtered rows (22 inverters, 4,994 readings) |
| `loss-audit-csv` | `POST /api/loss-audit-csv` | `POST /api/v2/audits` | same audit projection for the 3-inverter fixture |
| `models` | `GET /api/models` | `GET /api/v2/models` | default, target, model count, algorithm ids, feature order, 4 benchmarks, 9 importances |
| `forecast` | `GET /api/forecast` | `GET /api/v2/forecasts` | source, timezone, location, inverter count, algorithm, daily and hourly structure; numeric values only in fallback mode |

For every deterministic capability the harness also re-fetches v1 live and
compares it with the captured golden in `tests/golden/responses/` (when one
exists). A mismatch there means either the golden is stale or v1 changed, and is
reported as `golden drift`.

## Normalisation

The mappings live in `parity.py` and mirror `tests/golden/README.md`:

| v1 | Canonical / v2 |
|---|---|
| `expected_ac_power_per_inverter`, `total_station_ac_power` | `perInverterKw`, `stationTotalKw` |
| `all_algorithms` (dict keyed by Python name) | `models[]` keyed by algorithm id |
| `algorithm_used: "Gradient Boosting"` | `algorithm: "gradient-boosting"` |
| `WARNING (SOILING / THERMAL)`, `CRITICAL OUTAGE` | `WARNING`, `CRITICAL_OUTAGE` |
| `daily_summaries`, `avg_cloud_cover`, `peak_hour` | `daily`, `averageCloudCover`, `peakHour` |
| `plant_id` number | `plantId` string |
| `weather_source: "Open-Meteo Live Weather Forecast API"` | `source: "open-meteo"` |
| `weather_source: "Offline Clear-Sky Fallback Forecast"` | `source: "clear-sky-fallback"` |

Inverter rows are sorted by `(-lossKw, plantId, sourceKey)` before comparison so
that ties in v1's loss sort cannot cause a false diff. All other lists keep
their API order.

Float comparison uses a relative tolerance of `1e-6`.

### Additive v2 fields

v2 returns a few fields that v1 does not. The harness prints them as `note`
lines and does not fail:

- `statusLabel` on loss and inverter rows (human-readable form of the code).
- `algorithm` inside each model benchmark object.

These are additive contract improvements, not semantic differences.

## Forecast and live weather

Open-Meteo is nondeterministic, so a live run checks structure, counts, ordering
and the `station = per-inverter × count` identity, but skips numeric equality.

To compare the numbers, force the deterministic clear-sky fallback on both
sides by making the weather provider unreachable. `NO_PROXY` keeps loopback
traffic working:

```powershell
# v1 on 8005, fallback only
$env:HTTP_PROXY='http://127.0.0.1:9'; $env:HTTPS_PROXY='http://127.0.0.1:9'
$env:no_proxy='127.0.0.1,localhost'; $env:NO_PROXY='127.0.0.1,localhost'
python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8005

# v2 on 8006, same proxy variables, pointed at the v1 process for inference
$env:ASPNETCORE_URLS='http://127.0.0.1:8006'
$env:AiService__BaseUrl='http://127.0.0.1:8005/'
dotnet run --project src/SolarX.Api

python tests/parity/parity.py --v1-base http://127.0.0.1:8005 --v2-base http://127.0.0.1:8006
```

When both responses report `clear-sky-fallback`, the harness compares every
hourly row and daily aggregate numerically. This is the run used for the parity
sign-off.

## Recorded sign-off

The final migration check is stored in `results/`:

| File | Setup | Result |
|---|---|---|
| `live.txt` | v1 on 8001, v2 on 8003, live Open-Meteo | every capability PASS; forecast compared structurally |
| `fallback.txt` | v1 on 8005, v2 on 8006, weather proxy blocked | every capability PASS; forecast compared numerically |

Both runs exit `0` and report only the 73 additive `statusLabel` / benchmark
`algorithm` notes, so there are no semantic differences. Run the harness again
before the legacy `/api/*` routes are removed; after the strip only these
recorded results and the golden responses remain.
