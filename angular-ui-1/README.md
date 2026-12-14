# SolarX Classic Angular 22 UI (`angular-ui-1`)

Standalone **Angular 22** production frontend implementing the Classic **SolarX** design system (Light & Dark themes, orange sun branding, live API health badge, animated SVG digital twin, range sliders, inline input & CSV validation, and plain-English result explanations).

## Screens & Capabilities
- **`/simulator` — Power Simulator:** Interactive weather presets, 7 orange environmental sliders, animated `SolarVisualTwin` SVG array, per-inverter & plant-total AC power (`kW`), plain-English result explanation, and 4-model comparison bars.
- **`/loss-audit` — Loss Audit:** `Plant Fleet` tab (demo test split + authenticated `.csv` / `≤ 20 MB` upload with async progress & validation checks, 4 KPIs, plain-English fleet interpretation, filterable inverter diagnostics table) and `Single Check` tab (inline field validation + root-cause diagnosis & recommended action).
- **`/forecast` — 7-Day Forecast:** City presets + browser GPS, validated latitude/longitude, weather provider badge (`Open-Meteo Live` / `MET Norway Live` / `Clear-Sky Estimate`), clickable daily `kWh` cards, plain-English forecast summary, and 24-hour SVG area chart.
- **`/benchmarks` — ML Benchmarks:** Feature ablation (`R² = 0.7429` without `PLANT_ID` vs. `0.9035` leak-free 13-feature pipeline) and live 4-model metrics table (`XGBoost`, `Random Forest`, `Decision Tree`, `Linear Regression`).
- **`/guide` — Operator Guide:** End-user workflow reference, diagnostic thresholds, and live API contract reference.

## Local Development

```bash
cd angular-ui-1
npm install
npm start
```

Opens at `http://localhost:4200` (proxies/connects to `http://localhost:8000` in development and `https://solarx-ai.onrender.com` in production).

## Vercel Deployment (`main` branch)
1. In Vercel **Project Settings → Build and Deployment → Root Directory**, set **Root Directory** to `angular-ui-1` (or import a new Vercel project from the same repo on branch `main` with Root Directory `angular-ui-1`).
2. Framework Preset: **Angular** (auto-detected via `angular-ui-1/vercel.json`, output directory `dist/angular-ui-1/browser`).
3. Optional Environment Variable: `SOLARX_API_URL=https://solarx-ai.onrender.com` (already set as the default in `src/environments/environment.production.ts`).
