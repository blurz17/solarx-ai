# SolarX — Machine Learning Project Proposal

**Estimating Expected Solar AC Power, Diagnosing Hidden Plant Losses, and Forecasting 7-Day Generation**

- **PDF Proposal Deck (11 Slides):** [`SolarX_Project_Proposal.pdf`](SolarX_Project_Proposal.pdf)
- **PowerPoint Proposal Deck (11 Slides):** [`SolarX_Project_Proposal.pptx`](SolarX_Project_Proposal.pptx)
- **Team Members:** Ahmed Abdelrahman · Yousef Sarhan · Mai Ebrahim · Abdallah Ghazal · Yousef Mustafa

---

## 1. Problem Statement
Solar plant operators only see raw inverter `AC_POWER` (`kW`) rise and fall with changing sunlight, cloud cover, and ambient heat. Without a **weather-adjusted baseline**, operators face two costly problems:
- **False weather alarms:** Dispatching technicians on cloudy days when lower output is simply weather.
- **Missed sunny-day faults:** Losing **8–25%** of clean electricity for weeks due to daytime `0-kW` breaker trips, `+24 °C` thermal derating, partial shading, or dust accumulation.

Dedicated on-site pyranometer and reference-cell stations cost **`$10,000+`**, making hardware baselines impractical for most commercial rooftops and multi-inverter sites.

---

## 2. Project Objective
Build **SolarX** — an end-to-end Machine Learning and full-stack cloud platform that pairs standard inverter logs with open meteorological telemetry to deliver three core capabilities with **`$0` extra hardware**:

1. **Performance Estimation (`Power Simulator`):** Predict expected `AC_POWER` (`kW` per inverter and total station) from irradiation, ambient & module temperature, thermal differential (`TEMP_DIFF`), cloud cover, relative humidity, wind speed, and cyclical time-of-day (`HOUR_SIN`, `HOUR_COS`).
2. **Loss & Health Diagnostics (`Loss Audit`):** Compare actual vs. ML-expected output (`Loss = Expected − Actual`, `Performance Ratio = Actual / Expected`) on single readings or uploaded plant CSV logs to flag `Healthy` (`PR ≥ 90%`), `Warning` (`PR 75–90%` or `ΔT > 24 °C`), and `Critical` (`PR < 75%` or `0 kW` daytime trip) inverters.
3. **1–7 Day Live Generation Forecasting (`Forecast`):** Fetch live hourly weather forecasts from **Open-Meteo** (with **MET Norway** and deterministic **Clear-Sky** failover), estimate panel heating via **NOCT physics**, and predict 24-hour `kW` curves and daily `kWh` totals for any GPS coordinates.

---

## 3. Dataset & Machine Learning Methodology
- **Merged Dataset:** `77,098` daytime inverter intervals combining multi-inverter solar generation telemetry with historical **Open-Meteo** weather data.
- **Strict Chronological Split (Zero Future Leakage):**
  - **Train:** May 15 – Jun 7 (`53,338` rows)
  - **Validation:** Jun 8 – Jun 12 (`11,968` rows)
  - **Test (Unseen):** Jun 13 – Jun 17 (`11,792` rows)
- **Zero Station-ID Leakage:** `PLANT_ID` and `SOURCE_KEY` are deliberately excluded from model inputs so models learn universal physical weather-to-power relationships instead of memorizing specific faulty inverters.

| Algorithm | Train MAE (kW) | Val MAE (kW) | **Test MAE (kW)** | **Test RMSE (kW)** | **Test R²** |
|---|---|---|---|---|---|
| **Gradient Boosting** *(Winner)* | 98.45 | 86.69 | **86.50** | **178.80** | **0.7394** |
| **Random Forest** | 95.62 | 92.44 | 88.77 | 183.37 | 0.7259 |
| **XGBoost** | 94.79 | 87.53 | 90.42 | 181.70 | 0.7309 |
| **Linear Regression** | 138.14 | 115.58 | 122.67 | 193.70 | 0.6942 |

---

## 4. Production System Deliverables
- **Frontend (`angular-ui-1/`):** Standalone **Angular 22** web application deployed on **Vercel** (`https://solarx-ai.vercel.app`) with interactive Simulator, CSV Loss Audit, 7-Day Forecast, Model Benchmarks, and Operator Guide.
- **Public API (`src/`):** **ASP.NET Core 10** Clean Architecture REST API (`/api/v2`) with **Neon PostgreSQL 16**, JWT workspace persistence, RFC 7807 `ProblemDetails`, and live **Scalar OpenAPI** docs (`https://solarx-ai.onrender.com/scalar/v1`).
- **ML Inference Sidecar (`ai-service/`):** Private **Python 3.13 FastAPI** service serving all 4 serialized `.joblib` models inside a reproducible multi-stage **Docker** container.
