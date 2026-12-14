# SolarX — Solar AC Power Prediction, Loss Diagnostics & Live Forecasting

End-to-end Machine Learning and full-stack cloud platform for solar photovoltaic (PV) stations. Four calibrated regression models trained on **77,098 daytime inverter readings** (Kaggle Solar Generation + Open-Meteo Weather) are served by a **private Python 3.13 FastAPI inference sidecar**, an **ASP.NET Core 10 Clean Architecture API** (backed by **Neon PostgreSQL 16**), and an **Angular 22** web application (`angular-ui-1/`).

### Live Deployment & API Documentation
- **Live Web Application (Vercel):** https://solarx-ai.vercel.app
- **Live REST API v2 Health (Render Docker):** https://solarx-ai.onrender.com/health/ready
- **Interactive OpenAPI Reference (Scalar):** https://solarx-ai.onrender.com/scalar/v1
- **Project Proposal & Final Presentation:** [`docs/proposal/SolarX_Project_Proposal.pdf`](docs/proposal/SolarX_Project_Proposal.pdf) · [`docs/proposal/README.md`](docs/proposal/README.md) · [`docs/presentation/SolarX_Presentation.pdf`](docs/presentation/SolarX_Presentation.pdf)
- **End-User Guide & Architecture Docs:** [`docs/USER_GUIDE.md`](docs/USER_GUIDE.md) · [`docs/api/openapi.yaml`](docs/api/openapi.yaml)

---

## Application Screenshots

| Power Simulator | Loss & Health Audit |
|---|---|
| ![Simulator](solar%20screens/Screenshot%202026-11-24%20012634.png) | ![Loss Audit](solar%20screens/Screenshot%202026-11-24%20012701.png) |

| Live Weather Forecast | Model Benchmarks |
|---|---|
| ![Forecast](solar%20screens/Screenshot%202026-11-24%20012719.png) | ![Benchmarks](solar%20screens/Screenshot%202026-11-24%20012708.png) |

---

## Architecture

```text
Angular 22 Classic SolarX frontend (4200, `angular-ui-1/`) / Workspace UI (`frontend-ng/`)
      |  /api/v2/*
      v
SolarX.Api (ASP.NET Core 10, 8000)
      |
      +-- SolarX.Application   use cases, validation, ports
      +-- SolarX.Domain        weather, loss, audit, forecast rules
      +-- SolarX.Infrastructure
              |-- HTTP -> Python inference service (8001)
              |-- Open-Meteo forecast API
              +-- local CSV / data/processed/test.csv

Python service (8001): joblib models + scikit-learn/XGBoost prediction only.
```

The public API is **versioned at `/api/v2`**, uses **camelCase JSON** and returns **RFC 7807 ProblemDetails** errors. Business rules (loss thresholds, fleet aggregation, CSV handling, forecasting) live in C#. Python is inference-only and exposes no public routes.

### Projects

```text
SolarX.slnx
global.json                       # SDK pin (10.0.403)
Directory.Build.props
src/
  SolarX.Domain/                  # pure business rules, no dependencies
  SolarX.Application/             # handlers, validators, ports
  SolarX.Infrastructure/          # Python client, CSV, Open-Meteo, clock
  SolarX.Api/                     # controllers, v2 contracts, middleware
tests/
  SolarX.Domain.Tests/
  SolarX.Application.Tests/
  SolarX.Api.IntegrationTests/
ai-service/                       # Python inference service (/internal/* + /health)
angular-ui-1/                     # Classic SolarX Angular 22 UI (Vercel Root Directory: angular-ui-1)
frontend-ng/                      # Workspace Angular 22 UI
frontend/                         # Legacy React prototype
models/                           # trained .joblib files
data/processed/test.csv           # bundled audit demo dataset
```

---

## Core Capabilities

1. **Performance Estimation (`Simulator`)**
   - Estimates expected `AC_POWER` (kW per inverter and total fleet) from irradiation, ambient/module temperature, cloud cover, humidity, wind speed, and cyclical hour of day.
   - Compares predictions across **Gradient Boosting**, **XGBoost**, **Random Forest**, and **Linear Regression**.
2. **Loss & Health Diagnostics (`Loss Audit`)**
   - Compares actual output against ML-expected weather-adjusted output (`Loss = Expected − Actual`, `Performance Ratio = Actual / Expected`).
   - Flags dust/soiling, partial shading, thermal derating, and daytime inverter outages from uploaded CSVs or the bundled demo dataset.
3. **Next-Day & Multi-Day Forecasting (`Forecast`)**
   - Fetches live hourly weather from **Open-Meteo**, estimates panel heating with NOCT physics, and predicts 24-hour generation curves.
   - Falls back to a deterministic clear-sky forecast when offline.

---

## Model Benchmarks (Chronological Time-Series Split)

Data was split strictly by date (Train: May 15 – Jun 7, Validation: Jun 8 – Jun 12, Test: Jun 13 – Jun 17) with no station/inverter ID memorization.

| Algorithm | Train MAE | Val MAE | **Test MAE** | Train RMSE | Val RMSE | **Test RMSE** | **Test R²** |
|---|---|---|---|---|---|---|---|
| **Gradient Boosting** *(Winner)* | 98.45 | 86.69 | **86.50** | 206.12 | 181.77 | **178.80** | **0.7394** |
| **Random Forest** | 95.62 | 92.44 | 88.77 | 205.45 | 191.38 | 183.37 | 0.7259 |
| **XGBoost** | 94.79 | 87.53 | 90.42 | 203.38 | 182.25 | 181.70 | 0.7309 |
| **Linear Regression** | 138.14 | 115.58 | 122.67 | 240.04 | 202.81 | 193.70 | 0.6942 |

---

## Requirements

- .NET SDK **10.0.403** (pinned by `global.json`)
- Python **3.12+** with `pip install -r ai-service/requirements.txt`
- Node.js **20+** with `npm install` in `frontend-ng/` (product Angular frontend); `frontend/` is the legacy React reference app.

---

## Run Locally

### One click (Windows)

```bat
run_solarx.bat
```

or

```powershell
.\start_local.ps1
```

Three windows start:

| Process | Port |
|---|---|
| Python inference service | `127.0.0.1:8001` |
| ASP.NET Core API | `127.0.0.1:8000` |
| React + Vite | `localhost:5173` |

The legacy React reference opens at **http://localhost:5173**. Vite proxies `/api` to `http://localhost:8000`.

### Manual start

**1. Python inference service**

```bash
pip install -r ai-service/requirements.txt
python -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8001
```

**2. ASP.NET Core API**

```bash
dotnet run --project src/SolarX.Api
```

**3. Product frontend (Angular 22)**

Use the API, Python inference service, and PostgreSQL setup above as required. In a separate terminal:

```bash
cd frontend-ng
npm install
npm start
```

Open **http://localhost:4200**. Configure the API origin in `frontend-ng/src/environments/environment.ts`; production configuration is in `environment.production.ts`. See [`frontend-ng/README.md`](frontend-ng/README.md) for build, test, lint, and screen-development notes.

**4. Legacy React reference (optional)**

```bash
cd frontend
npm install
npm run dev
```

### Reproducible Docker Deployment (ASP.NET Core 10 + Python 3.13 Sidecar)

Build and run both backend runtimes identically to production using the multi-stage root `Dockerfile`:

```bash
docker build -t solarx-backend .
docker run -p 8000:8000 \
  -e PORT=8000 \
  -e SOLARX_AUTO_MIGRATE=true \
  -e "ConnectionStrings__SolarX=Host=...;Database=solarx;Username=...;Password=..." \
  -e "Jwt__SigningKey=replace-with-32-byte-secret-key-minimum" \
  solarx-backend
```

---

## API v2

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v2/predictions` | Predict AC power |
| `POST` | `/api/v2/loss-assessments` | Single loss/health assessment |
| `GET` | `/api/v2/audits/demo` | Audit the bundled demo dataset |
| `GET` | `/api/v2/forecasts` | Weather-driven forecast |
| `GET` | `/api/v2/models` | Algorithms, benchmarks, feature importance |
| `GET` | `/health` | Live health (checks Python models) |
| `GET` | `/health/ready` | Readiness (checks Python models) |

The full API v2 contract exposes 31 controller routes (auth, workspaces, datasets, analytics, recommendations, settings, models, health and audits); see `docs/api/openapi.yaml` for the complete operation list.

Algorithm IDs are stable kebab-case values: `gradient-boosting`, `xgboost`, `random-forest`, `linear-regression`.

### Prediction example

```json
POST /api/v2/predictions
{
  "weather": {
    "irradiation": 0.75,
    "ambientTemperature": 31,
    "moduleTemperature": 48,
    "relativeHumidity": 40,
    "cloudCover": 25,
    "windSpeed": 10,
    "hour": 12
  },
  "algorithm": "gradient-boosting",
  "inverterCount": 3
}
```

```json
{
  "algorithm": "gradient-boosting",
  "perInverterKw": 790.0,
  "stationTotalKw": 2370.0,
  "inverterCount": 3,
  "models": [
    { "algorithm": "gradient-boosting", "name": "Gradient Boosting", "perInverterKw": 790.0 }
  ],
  "derived": {
    "moduleTemperature": 48.0,
    "tempDiff": 17.0,
    "hourSin": 0.0,
    "hourCos": -1.0
  }
}
```

Axios/fetch clients should read `detail` from **ProblemDetails** on errors.

### CSV audit columns

Required: `DATE_TIME`, `AC_POWER`, `IRRADIATION`.

Optional (defaults applied): `PLANT_ID`, `SOURCE_KEY`, `AMBIENT_TEMPERATURE`, `MODULE_TEMPERATURE`, `relative_humidity_2m`, `cloud_cover`, `wind_speed_10m`.

Column aliases are case-insensitive (`power`, `irradiance`, `inverter_id`, `temperature_2m`, etc.). Upload limit: **10 MB**.

---

## Internal inference boundary

The ASP.NET API calls the Python service on localhost only:

- `POST /internal/infer` — batch prediction from already-engineered features.
- `GET /internal/models` — loaded algorithm names.

Python remains responsible only for loading `.joblib` models and calling `model.predict(...)`.

---

## Tests

```bash
dotnet test SolarX.slnx
```

The solution includes domain, application and API integration test projects. Integration tests use `WebApplicationFactory` and WireMock for the Python service.

---

## Repository Structure

```text
├── ai-service/                  # Private FastAPI inference service
│   ├── app/
│   │   ├── config.py            # Model paths & feature list
│   │   ├── main.py              # /health, /internal/infer, /internal/models
│   │   ├── schemas.py           # Pydantic schemas
│   │   └── service.py           # Model loading + inference only
│   └── requirements.txt
├── frontend/                    # React 18 + Vite web UI (port 5173)
│   ├── src/
│   │   ├── components/          # Header, Icons, SolarVisualTwin
│   │   ├── context/             # ThemeContext
│   │   ├── pages/               # Simulator, Loss Audit, Forecast, Benchmarks, Docs
│   │   └── services/solarApi.js # /api/v2 client
│   ├── package.json
│   └── vite.config.js
├── src/                         # .NET Clean Architecture solution
├── tests/                       # .NET test projects
├── models/                      # Trained .joblib models
├── data/
│   ├── raw/                     # Kaggle plant CSVs + Open-Meteo history
│   └── processed/               # Merged dataset + Train/Val/Test splits
├── notebooks/                   # Full ML lifecycle
├── scripts/merge_datasets.py
├── global.json
├── SolarX.slnx
├── run_solarx.bat
└── start_local.ps1
```
