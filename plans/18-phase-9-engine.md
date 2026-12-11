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

- [x] **F9-06** Typed forecast models/service and signal store; form with API-bounded latitude, longitude, days, inverterCount, supported algorithm selection, optional server default; chart mapping uses chronological returned `time` values.
- [x] **F9-07** Daily cards render each returned entry with date, peakStationKw, totalEnergyKwh, peakHour, averageCloudCover, maxTemperatureC; horizontal scrolling supports narrow screens and an empty series has an explicit message.
- [x] **F9-08** Hourly chart uses one `sc-line-chart` series for `predictedStationTotalKw` in kW, ordered by returned ISO `time` and with a truthful accessible label. Irradiation is intentionally not overlaid because it has a different unit and scale.
- [x] **F9-09** Response-driven fallback banner appears only when the returned `source !== "open-meteo"`, with the exact required copy.
- [x] **F9-10** Engine regression specs cover simulator request/result and nested validation mapping, loss status code/label mapping, and forecast query parameters, validation/errors, result mapping, empty data, chronology, and source banner conditions.

**Chart decision:** use a single station-power series; do not overlay irradiation because W/m² and kW are different units/scales and the chart is intentionally single-axis.

**Phase exit:** the reference app's three live tools fully reproduced in the new shell.
