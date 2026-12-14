# SolarX — Rubric Defense Q&A Bank

Prepared for **Ahmed Abdelrahman**, **Abdallah Ghazal**, **Mai Ebrahim**, **Yousef Sarhan**, and **Yousef Mustafa** (Supervisors: **Asmaa Naguib**, **Salma Ali**).

---

## 1. UI / UX Questions

### Q1: "How did you design the user flow so non-ML plant operators aren't overwhelmed?"
- We organized the Angular 22 interface around **three direct operational questions** in the top pill bar (`Simulator` = *"What should my panels produce right now?"*, `Loss Audit` = *"Are any inverters losing power?"*, `Forecast` = *"How much energy will we generate over the next 1–7 days?"*), backed by 1-click weather/city presets, progressive disclosure (anonymous exploration works immediately; login triggers only for custom CSV uploads), and plain-English explanation banners on every result.

### Q2: "How does your input validation work across frontend and backend?"
- **Client layer (Angular 22):** Instant inline bounds checking (`Irradiation 0–1.5 kW/m²`, `Latitude -90..90`, `Longitude -180..180`, `Inverters 1–500`, `.csv` extension & `≤ 20 MB` file cap) blocks invalid calls immediately with red field-level hints.
- **Server layer (ASP.NET Core 10):** `FluentValidation` validators enforce all domain bounds and return standardized **RFC 7807 `ProblemDetails`** (`application/problem+json`), while uploaded CSVs run row-by-row schema/range checks with actionable fix hints before batch inference.

---

## 2. Deployment & Architecture Questions

### Q3: "How do ASP.NET Core 10 and Python scikit-learn/XGBoost run together in production?"
- Both runtimes are packaged inside a single multi-stage `Dockerfile` deployed on **Render** (`https://solarx-ai.onrender.com`):
  - **ASP.NET Core 10** binds to the public `$PORT`, handles JWT auth, rate limiting, **Neon PostgreSQL 16** persistence, and domain rules (`~115 MB` RSS with `DOTNET_gcServer=0`).
  - **Python 3.13 FastAPI (`ai-service`)** runs privately on `127.0.0.1:8001` (`178.7 MB` RSS with `OPENBLAS_NUM_THREADS=1`), scoring `5,000`-row batches via `/internal/infer` with zero public internet exposure.
  - **Angular 22** is deployed on **Vercel's** global edge CDN (`https://solarx-ai.vercel.app`).

### Q4: "What happens if the external weather API fails or rate-limits your server during a live demo?"
- `SolarX.Infrastructure` implements a **3-tier weather resilience chain**:
  1. Primary: **Open-Meteo** (`5s` fast timeout).
  2. Secondary live global backup: **MET Norway (`api.met.no`)**.
  3. Tertiary offline fallback: **Clear-Sky solar geometry estimator**, explicitly badged in the UI so operators always know the forecast source.

---

## 3. ML & Market Readiness Questions

### Q5: "Why did you exclude `PLANT_ID` and `SOURCE_KEY` (inverter ID), and why is Test `R² = 0.7394`?"
- First, Train (`0.7410`), Validation (`0.7402`), and unseen chronological Test (`0.7394`) match to **0.0016**, proving **zero overfitting**.
- Second, if the model saw `SOURCE_KEY`, it would memorize faulty inverters as *"normally producing 25% less"* — hiding the exact losses we need to detect! Excluding IDs makes the model a pure weather baseline (`74%` weather variance), leaving the remaining `~26%` non-weather variance exposed as our diagnostic loss signal (`496` daytime `0-kW` outages and `19–32%` worst inverter deficits).

### Q6: "Why predict `AC_POWER` instead of `DC_POWER` or `DAILY_YIELD`?"
- `DAILY_YIELD` and `TOTAL_YIELD` are cumulative energy totals that cause target leakage. During EDA, we also caught that Plant 1 logged `DC_POWER` **10.21× higher** than `AC_POWER` (`median DC/AC = 10.21` vs `1.02` in Plant 2), making `AC_POWER` (`kW`) the clean, consistent grid-output target.

### Q7: "What is your biggest technical limitation for deploying on a brand-new 50 MW solar farm tomorrow?"
- **Nameplate capacity normalization:** because our current target is raw per-inverter `kW` learned from reference inverters, deploying on a farm with larger or smaller string inverters requires scaling predictions by nameplate rating (`kW / kWp`) and calibrating across 12 months of local seasonal weather (Phase I–II of our roadmap).

---

## 4. GitHub & Documentation Questions

### Q8: "How is your repository organized for maintainability and new developers?"
- Strict **.NET 10 Clean Architecture** (`SolarX.Domain` has zero external dependencies; `SolarX.Application` holds use cases & validators; `SolarX.Infrastructure` isolates EF Core, Python HTTP, and weather clients; `SolarX.Api` exposes `/api/v2` + Scalar OpenAPI `/scalar/v1`), paired with automated `Domain`, `Application`, and `Api.IntegrationTests` suites, reproducible Jupyter notebooks (`01`–`05`), `docs/USER_GUIDE.md`, and `README.md` Docker/local startup guides.
