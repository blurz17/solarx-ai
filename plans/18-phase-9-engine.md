# Phase F9 · Engine screens — simulator, loss assessment, forecast

**Goal:** the live-engine screens the backend serves but the Figma never designed (D-01): predictions simulator, single loss assessment, forecast. These keep the React reference app's functionality in the new design system.
**Depends on:** F3 (shell), F4 (sc-line-chart reuse).
**Exit criteria:** all three screens round-trip live; validation errors map to fields; the forecast renders the hourly curve + daily cards + fallback banner.

---

## TODO

### Simulator (`/predictions`)

- [ ] **F9-01** `features/predictions/simulator-store.ts` + form model: seven weather fields (with range validators mirroring the API: irradiation 0–1.5, humidity 0–100, cloud 0–100, hour 0–23, temps/wind sane bounds), algorithm select (from `GET /models` or the fixed four), inverterCount 1–500 stepper (default 1). **All seven fields always sent.**
- [ ] **F9-02** Simulator result card: perInverterKw + stationTotalKw metric tiles, model comparison table (models[] rows), derived features readout (moduleTemperature, tempDiff, hourSin, hourCos).
- [ ] **F9-03** Simulator errors: 400 → `errors.weather.irradiation` etc. mapped to the fields; 503 upstream → alert "The prediction service is unavailable."

### Loss assessment (`/loss-assessment`)

- [ ] **F9-04** `features/predictions/loss-assessment/`: form (actualAcPowerKw + seven weather fields + algorithm), result card (expected, actual, loss kW + %, performance ratio, status badge + statusLabel, diagnosis paragraph, recommendation paragraph). Status colors per 05-screen-specs §11.
- [ ] **F9-05** Loss errors as simulator + status code display for every LossStatus value (HEALTHY, WARNING, CRITICAL, CRITICAL_OUTAGE, CRITICAL_UNDERPERFORMANCE, STANDBY).

### Forecast (`/forecast`)

- [ ] **F9-06** `features/forecast/forecast-store.ts`: params form (latitude, longitude w/ defaults 12.97/77.59, days 1–7 default 3, inverterCount, algorithm) + forecast resource; hourly → chart data mapping (predictedStationTotalKw by hour).
- [ ] **F9-07** Daily cards row: date, peakStationKw, totalEnergyKwh, peakHour, averageCloudCover, maxTemperatureC — one card per `daily[]` entry (horizontal scroll on mobile).
- [ ] **F9-08** Hourly chart: `sc-line-chart` (x=hour, y=predictedStationTotalKw) with irradiation as a dashed overlay series (dual scale) — or single series if the dual scale fights the chart kernel; decide during build, note the choice in the PR.
- [ ] **F9-09** Fallback banner: `source !== "open-meteo"` → info alert "Live weather unavailable — showing a clear-sky estimate."
- [ ] **F9-10** Engine specs: simulator happy + validation mapping; loss status badge mapping; forecast fallback banner condition.

**Phase exit:** the reference app's three live tools fully reproduced in the new shell.
