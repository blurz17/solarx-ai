# Postman smoke tests

A trimmed collection that proves the ASP.NET Core API is reachable and returns
the expected shape. It is intentionally small; the exhaustive contract checks
live in `tests/parity/` and the unit tests.

```
postman/
├── SolarX.postman_collection.json   # 5 requests
├── SolarX.postman_environment.json  # baseUrl, algorithm
├── fixtures/sample-audit.csv        # manual CSV-upload fixture
├── run-newman.ps1                   # Newman runner
└── README.md
```

## What it covers

| Request | Endpoint | Asserts |
|---|---|---|
| Health | `GET /health` | 200, `status: ok`, four loaded algorithms |
| Predict power | `POST /api/v2/predictions` | 200, algorithm echo, `stationTotal = perInverter × count`, four models, derived features |
| Demo audit | `GET /api/v2/audits/demo` | 200, both demo plants, non-empty inverters, active-reading count |
| Forecast (one day) | `GET /api/v2/forecasts?days=1` | 200, one daily summary, 24 hourly rows, station-total identity |
| Predict power – irradiation out of range | `POST /api/v2/predictions` | 400, `application/problem+json`, an `irradiation` error key |

## Run

The stack must already be running (`run_solarx.bat` or `start_local.ps1`).

```powershell
powershell -ExecutionPolicy Bypass -File postman/run-newman.ps1
```

Override the target or algorithm:

```powershell
powershell -ExecutionPolicy Bypass -File postman/run-newman.ps1 `
    -BaseUrl http://127.0.0.1:8003 `
    -Algorithm xgboost
```

Newman is fetched with `npx --yes newman` on first use, so Node.js is required
and the first run needs network access.

## CSV fixture

`fixtures/sample-audit.csv` is the same 3-inverter fixture used by the golden
tests. It is kept for manual upload checks against
`POST /api/v2/audits`; it is not part of the trimmed automated collection.

```powershell
curl.exe -X POST "http://127.0.0.1:8000/api/v2/audits?algorithm=gradient-boosting" `
    -F "file=@postman/fixtures/sample-audit.csv;type=text/csv"
```
