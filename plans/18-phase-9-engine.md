# Phase F9 · Engine screens — simulator, loss assessment, forecast

**Goal:** the live-engine screens the backend serves but the Figma never designed (D-01): predictions simulator, single loss assessment, forecast. These keep the React reference app's functionality in the new design system.
**Depends on:** F3 (shell), F4 (sc-line-chart reuse).
**Exit criteria:** all three screens round-trip live; validation errors map to fields; the forecast renders the hourly curve + daily cards + fallback banner.

---

## TODO

### Simulator (`/predictions`)

- [x] **F9-01** Typed prediction models/service and signal store; simulator form with seven bounded weather fields, supported algorithm selection, optional server default, and required inverterCount 1–500 (default 1). **All seven fields always sent.**
- [x] **F9-02** Simulator result card renders API perInverterKw + stationTotalKw, models[] comparison and derived features only after a successful response.
- [x] **F9-03** Simulator errors map real 400 field errors (including nested weather keys), retain general ProblemDetails detail, and show "The prediction service is unavailable." for 503.

### Loss assessment (`/loss-assessment`)

- [x] **F9-04** Loss assessment form (actualAcPowerKw + seven weather fields + optional algorithm) and API-tied result (expected, actual, loss kW + %, performance ratio, status badge + statusLabel, diagnosis and recommendation). Status styling uses green/neutral tokens only; legacy band palette does not introduce red/orange.
- [x] **F9-05** Loss errors map real field errors; status code and API-provided label are displayed for every supported LossStatus code. Tests cover six codes and green/neutral styling, validation and 503 errors.

### Forecast (`/forecast`)

- [ ] **F9-06** `features/forecast/forecast-store.ts`: params form (latitude, longitude w/ defaults 12.97/77.59, days 1–7 default 3, inverterCount, algorithm) + forecast resource; hourly → chart data mapping (predictedStationTotalKw by hour).
- [ ] **F9-07** Daily cards row: date, peakStationKw, totalEnergyKwh, peakHour, averageCloudCover, maxTemperatureC — one card per `daily[]` entry (horizontal scroll on mobile).
- [ ] **F9-08** Hourly chart: `sc-line-chart` (x=hour, y=predictedStationTotalKw) with irradiation as a dashed overlay series (dual scale) — or single series if the dual scale fights the chart kernel; decide during build, note the choice in the PR.
- [ ] **F9-09** Fallback banner: `source !== "open-meteo"` → info alert "Live weather unavailable — showing a clear-sky estimate."
- [ ] **F9-10** Engine specs: simulator happy + validation mapping; loss status badge mapping; forecast fallback banner condition.

**Phase exit:** the reference app's three live tools fully reproduced in the new shell.
