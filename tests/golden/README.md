# Golden responses (v1 Python API)

These files are the regression baseline for the ASP.NET Core migration. Each one
is a real response from the **legacy FastAPI backend** (`backend/app`), captured
before any Python code was moved or stripped. The migration must reproduce these
values (after the documented normalisation) on `/api/v2`.

Nothing here is used at runtime. These are test fixtures only.

## How they were produced

The legacy app was started unchanged from the repository root:

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8001
```

Then, with that process listening:

```powershell
python tests/golden/capture.py
```

`capture.py` calls the public v1 endpoints over HTTP, writes the raw JSON
response, and records status, content type, URL and timestamps in
`manifest.json`. It never imports endpoint logic to fake a response.

Environment at capture time:

| Item | Value |
|---|---|
| Python | 3.13.13 |
| Models | `models/*.joblib` (4 algorithms, Gradient Boosting default) |
| Demo dataset | `data/processed/test.csv` |
| Default algorithm | `Gradient Boosting` |

## Layout

```
tests/golden/
├── capture.py                  # reproduces everything below
├── manifest.json               # status, URL, content type, capture time per file
├── fixtures/sample-audit.csv   # 3 inverters x 3 readings upload fixture
├── requests/                   # exact request bodies / query values
└── responses/
    ├── health.json
    ├── models.json
    ├── predict.json
    ├── loss-check.json
    ├── demo-audit.json
    ├── loss-audit-csv.json
    ├── forecast.json
    ├── forecast-fallback.json
    └── errors/predict-irradiation-out-of-range.json
```

## What each golden covers

| File | Endpoint | Why it is here |
|---|---|---|
| `health.json` | `GET /api/health` | Model registry availability and default algorithm. |
| `models.json` | `GET /api/models` | Static metadata: 4 benchmarks, 9 feature importances, feature order. |
| `predict.json` | `POST /api/predict` | `module_temperature: null`, so the ambient + 25 × irradiation fallback is exercised. `inverter_count: 4` pins the station-total rule. |
| `loss-check.json` | `POST /api/loss-check` | Actual power chosen to land in the WARNING band (0.78 ≤ PR < 0.90). |
| `demo-audit.json` | `GET /api/demo-audit` | Full bundled dataset: 9,922 active readings, 44 inverters, 5 days, 2 plants. |
| `demo-audit-plant.json` | `GET /api/demo-audit?plant_id=4136001` | Same dataset filtered to plant 4136001: 4,994 readings, 22 inverters, and `available_plants` contains only the selected plant. |
| `loss-audit-csv.json` | `POST /api/loss-audit-csv` | `fixtures/sample-audit.csv`: 3 inverters that land in HEALTHY, WARNING and CRITICAL, plus 2 daytime outage readings. |
| `forecast.json` | `GET /api/forecast` | Live Open-Meteo response, 3 days × 24 hours. |
| `forecast-fallback.json` | in-process | Same forecast code with the weather HTTP call patched to fail, forcing the clear-sky fallback. |
| `errors/…-out-of-range.json` | `POST /api/predict` | Legacy validation shape (HTTP 422, `detail[]`). |

### Fixture intent

`fixtures/sample-audit.csv` has three inverters with identical weather and
different actual power, so each health band is represented:

| Inverter | Mean actual (W) | Mean PR | Expected status |
|---|---|---|---|
| `INV-01` | 800.0 | ≈ 0.977 | `HEALTHY` |
| `INV-02` | 705.0 | ≈ 0.861 | `WARNING` |
| `INV-03` | 15.0 (2 zero readings) | ≈ 0.018 | `CRITICAL` |

Because the weather columns are identical, the fixture also pins the
**fleet ratio = mean of per-reading ratios** rule: the v1 summary reports
`fleet_performance_ratio = 0.619`, which is not `sum(actual) / sum(expected)`.

## Determinism

| Golden | Deterministic? | Notes |
|---|---|---|
| `predict`, `loss-check`, `demo-audit`, `demo-audit-plant`, `loss-audit-csv`, `models`, `health` | Yes | Same model files + same inputs ⇒ same output. |
| `forecast.json` | **No** | Calls the live Open-Meteo API. Values and dates change between captures. |
| `forecast-fallback.json` | Values yes, dates no | Clear-sky weather is a function of hour only; the date moves with the clock. |

Do not assert `forecast.json` numbers. Compare its structure (72 hourly rows per
3 days, 24 rows/day, `source`, field presence, ranges). For numeric parity of
the fallback path, compare values by hour of day, not by absolute date.

## v1 ↔ v2 parity contract

Byte-identical JSON is not the goal and is not possible by design. Parity means
**semantic equality after a documented normaliser**:

| v1 | v2 |
|---|---|
| `expected_ac_power_per_inverter` | `perInverterKw` |
| `total_station_ac_power` | `stationTotalKw` |
| `algorithm_used: "Gradient Boosting"` | `algorithm: "gradient-boosting"` |
| `status: "WARNING (SOILING / THERMAL)"` / `"CRITICAL OUTAGE"` | `WARNING` / `CRITICAL_OUTAGE` |
| `daily_summaries`, `avg_cloud_cover`, `peak_hour` | `daily`, `averageCloudCover`, `peakHour` |
| `plant_id: 4136001` (number) | `plantId: "4136001"` (string) |
| HTTP 422 `{ detail: [...] }` | HTTP 400 `application/problem+json` |
| `"Open-Meteo Live Weather Forecast API"` | `open-meteo` |

The parity harness (added in a later commit) defines these mappings in one
place and fails on any un-normalised difference.

## Executable check (CI)

`verify.py` runs these fixtures against a live `/api/v2` and fails on any drift.
It reuses the canonicalisers from `tests/parity/parity.py`, so v1/v2 parity and
the golden baseline cannot disagree about what "equal" means.

```powershell
# with the Python service on 8001 and the API on 8000
python tests/golden/verify.py --base http://127.0.0.1:8000
```

Deterministic fixtures are compared numerically. `forecast.json` is compared
structurally because it may come from the live provider. The out-of-range
request asserts HTTP 400, `application/problem+json` and a non-empty `errors`
map naming the irradiation field. `health.json` is compared after mapping Python
algorithm names to ids.

CI runs this in the `golden` job. A second, independent job
(`scripts/check-golden-changes.ps1`) refuses a fixture edit — anything under
`responses/`, `requests/`, `fixtures/` or `manifest.json` — unless the commit
body carries a line starting with `contract-change:`. That keeps a real output
change from looking like a test-only refresh.

## Refreshing a golden

Only refresh **before** changing the Python service, and keep the change in its
own commit so the diff is reviewable. Put a `contract-change:` line in that
commit body — the CI guard requires it:

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8001
python tests/golden/capture.py
```

`forecast.json` will legitimately change every run; that is why it is compared
structurally.
