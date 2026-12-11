# 03 · Backend Gap Analysis — contract truth vs Figma wishes

Every wire shape the frontend will consume, extracted from `src/SolarX.Api/Contracts/*.cs`, the controllers, `docs/api/openapi.yaml` and `docs/api/frontend-endpoints.md` (2026-12-11 audit). Where the Figma file disagrees, the divergence is recorded here with its resolution.

**Rule: this file is the truth for wire shapes. If a response field below is missing from the API, the UI state it would have driven is CUT — never faked.**

---

## 1. Conventions

| Item | Value |
|---|---|
| Base URL (dev) | `http://localhost:8000` — call `/api/v2/...` directly (CORS allows 4200). No proxy needed, but a dev proxy is acceptable; the Angular app must work without the Vite proxy the React app used. |
| Casing | camelCase both ways |
| Errors | RFC 7807 `ProblemDetails`: `{type, title, status, detail, errors}`. `title` = machine code. Validation adds `errors: {field: [messages]}` |
| Auth | `Authorization: Bearer <accessToken>` on all `/api/v2/datasets*`, `/api/v2/workspaces*`, `/api/v2/settings*`, `/api/v2/analytics*`, `/api/v2/recommendations*` calls. Auth endpoints themselves are anonymous. |
| Dates | `yyyy-MM-dd` calendar, ISO-8601 with offset instants |
| Enums | uppercase strings (`HEALTHY`, `WARNING`, `CRITICAL`, `CRITICAL_OUTAGE`, `CRITICAL_UNDERPERFORMANCE`, `STANDBY`, `URGENT`, `SOON`, `MONITOR`, `OK`) |
| Rate limits | login 10/5min/IP + 5/15min/email; password-reset 5/h/email + 20/h/IP → 429 + `Retry-After` |

**Error codes to switch on (`title`):** `validation_failed` 400 · `bad_request` 400 · `not_found` 404 · `invalid_credentials` 401 · `token_expired` 401 · `invalid_current_password` 400 · `email_taken` 409 · `unknown_model` 400 · `dataset_invalid` 409 · `dataset_not_processed` 409 · `payload_too_large` 413 · `unsupported_media_type` 415 · `upstream_unavailable` 503. Plus framework 400/415/500/503 and 429 with `Retry-After` (key on status, not title).

---

## 2. Endpoint wire shapes (implemented, from C# contracts)

### 2.1 Auth

```
POST /auth/register      {email, password, displayName?}
  201 → {userId, email, displayName, workspaceId, roles[]}          (no tokens)
  400 validation_failed · 409 email_taken
POST /auth/login         {email, password, rememberMe}
  200 → {accessToken, expiresIn, refreshToken, user{userId,email,displayName,workspaceId,roles[]}}
  401 invalid_credentials · 400 validation_failed · 429 (lockout/rate)
POST /auth/refresh       {refreshToken} → 200 same session shape · 401 token_expired
POST /auth/logout        {refreshToken?} → 204
GET  /auth/me            → user summary · 401
POST /auth/change-password {currentPassword, newPassword, confirmPassword}
  204 (empty body = no-op) · 400 invalid_current_password / validation_failed
POST /auth/password-reset  {email, newPassword, confirmPassword}     [anonymous, D9]
  204 (all sessions revoked) · 404 not_found (unknown email) · 400 validation_failed
```

### 2.2 Datasets (all bearer)

```
POST /datasets                multipart(file) → 202 {datasetId, status:"queued"}
  413 payload_too_large (20MB) · 415 unsupported_media_type (CSV only) · 400
GET  /datasets                → {items[{id,originalFilename,status,createdAt,processedAt?}], totalCount}
GET  /datasets/{id}           → {id, status, progress(0..1), originalFilename, byteSize, createdAt,
                                counts{rowsTotal,rowsAccepted,rowsRejected}, checks[], errorMessage?}
  status: queued|validating|validated|invalid|processing|processed|failed
  check: {code, severity(error|warning|defaulted), message, fixHint?, affectedRows, sampleRows}
POST /datasets/{id}/process   → 202 {datasetId, status:"processing"} · 409 dataset_invalid
POST /datasets/{id}/reprocess {algorithm?} → 202 · 409
GET  /datasets/{id}/preview?rows=20 → {columns[], rows[[]]}  (rows: heterogeneous JSON values)
GET  /datasets/{id}/audit?algorithm=&plantId= → AuditResponse · 409 dataset_not_processed
DELETE /datasets/{id}         → 204
```

### 2.3 Analytics (bearer)

```
GET /analytics/kpis →
  { totalPanels, averageSoilingRatio, panelsRequiringCleaning,
    fleetPerformanceRatio, energyLostKwh, lastUpdated,
    deltas{ averageSoilingRatio, panelsRequiringCleaning, periodDays } }

GET /analytics/soiling-trend?from&to&granularity=day|week&panelId&plantId →
  { granularity, points[{ date, averageSoilingRatio, p90SoilingRatio,
                          panelsRequiringCleaning, confidence }] }
  (from/to default last 30 days; range ≤ 366 days)

GET /analytics/distribution?feature&bins&from&to →
  { feature, unit, bins[{from, to, count}], stats{min,max,mean,median,count} }

GET /analytics/quartiles?features&from&to →
  { series[{ feature, min, q1, median, q3, max, outliers[] }] }

GET /analytics/correlation?features&from&to →
  { features[], matrix[][] }  (symmetric Pearson)

GET /analytics/scatter?x&y&maxPoints&from&to →
  { x, y, totalPoints, sampled, points[{x, y, panelId, timestamp}] }
  (maxPoints ≤ 5000, deterministic sampling)

Feature values: IRRADIATION, AMBIENT_TEMPERATURE, MODULE_TEMPERATURE, ...
 (accepts what the dataset holds; default sets per endpoint)
```

### 2.4 Recommendations (bearer)

```
GET /recommendations/cleaning →
  { generatedAt, summary{urgent, soon, monitor, ok, totalRecoverableKwh},
    items[{ panelId, inverterKey, plantName, soilingRatio, lossPercent, trend,
            priority, band(URGENT|SOON|MONITOR|OK), reason, recoverableKwh,
            estimatedSaving?, currency?, lastCleanedAt?, confidence }] }
POST /recommendations/cleaning/{panelId}/acknowledge {cleanedAt?, note?} →
  { panelId, lastCleanedAt }
GET /recommendations/cleaning/history?panelId? →
  { items[{ panelId, cleanedAt, note?, by?, soilingRatioBefore? }] }
```

### 2.5 Workspaces & fleet (bearer)

```
GET /workspaces/current → { id, name, isDemo, plan, panelCount, plantCount, createdAt }
GET /workspaces/current/model      → { activeModelId, configured, updatedAt? }
PUT /workspaces/current/model      { modelId } → 200 · 400 unknown_model (detail lists valid ids)
GET /workspaces/current/evaluation →
  { activeModelId, dataset{datasetId, rows, from, to}?, metrics{mae?,rmse?,r2?,mape?,samples}?,
    benchmarks[{algorithm,name,isWinner,isActive,testMae,testR2}],
    featureImportances[{feature,label,importance}] }
GET /plants                    → [{id, name, externalPlantId, capacityKwp, inverterCount}]
GET /plants/{plantId}/inverters → [{id, sourceKey, name, capacityKw, panelCount}]
```

### 2.6 Settings (bearer)

```
GET /settings/profile → { displayName?, email, timezone?, locale? }
PUT /settings/profile { displayName?, email?, timezone?, locale? } → 200 · 400 · 409 email_taken
```

### 2.7 Live engine (anonymous today)

```
POST /predictions         {weather{irradiation,ambientTemperature,moduleTemperature,
                          relativeHumidity,cloudCover,windSpeed,hour}, algorithm?, inverterCount(1-500)}
  → {algorithm, perInverterKw, stationTotalKw, inverterCount,
     models[{algorithm,name,perInverterKw}], derived{moduleTemperature,tempDiff,hourSin,hourCos}}
POST /loss-assessments    {actualAcPowerKw, weather, algorithm?}
  → {algorithm, actualKw, expectedKw, lossKw, lossPercent, performanceRatio,
     status, statusLabel, diagnosis, recommendation}
GET  /forecasts?latitude&longitude&days&inverterCount&algorithm →
  { source, timezone, location{latitude,longitude}, inverterCount, algorithm,
    daily[{date, peakStationKw, totalEnergyKwh, peakHour, averageCloudCover, maxTemperatureC}],
    hourly[{time, date, hour, irradiation, shortwaveRadiationWm2, ambientTemperatureC,
            cloudCover, humidity, windSpeed, predictedPerInverterKw, predictedStationTotalKw}] }
GET  /models → { defaultAlgorithm, target, totalModels, loadedAlgorithms[],
  algorithms[{id,name,pythonName,isDefault,isLoaded}], features[],
  benchmarks[{algorithm,name,isWinner,trainMae,valMae,testMae,trainRmse,valRmse,testRmse,trainR2,valR2,testR2,notes}],
  featureImportances[{feature,label,importance}] }
GET  /audits/demo?algorithm&plantId → AuditResponse
GET  /health | /health/live | /health/ready → {status, version, modelsLoaded, defaultAlgorithm, algorithmsAvailable[]}
```

`AuditResponse` = `{algorithm, availablePlants[], summary{activeReadings, inverterCount, averageActualKw, averageExpectedKw, averageLossKw, fleetPerformanceRatio, daytimeOutageReadings, healthyInverters, warningInverters, criticalInverters}, inverters[{plantId, sourceKey, readings, actualKw, expectedKw, lossKw, performanceRatio, outageCount, status, statusLabel, diagnosis, recommendation}], dailyTrend[{date, actualKw, expectedKw, lossKw, performanceRatio}]}`

---

## 3. Divergences: Figma vs backend (the decision table)

| ID | Topic | Figma says | Backend says | Resolution |
|---|---|---|---|---|
| **D-01** | Cleaning / predictions / forecast / loss-audit screens | No frames | Endpoints implemented | Build from contract; design-system styling; card/list/metric layout patterns |
| **D-02** | Cleaning endpoints | (no screen) | `RecommendationsContracts.cs` + openapi live; TODO.md calls phase 5 out-of-scope | Build the screen; leave TODO.md phases untouched (frontend work, not a phase-5 revival) |
| **D-03** | Model-eval static "train/val" pairs | 4 cards with hardcoded numbers | `GET /workspaces/current/evaluation` metrics + benchmarks + `isActive` | Use live payload; same card layout |
| **D-04** | Dashboard metric placeholders | "The Shape of Data :", "(136476,29)", "Missing values", "in 4 rows" | `GET /analytics/kpis` | Real labels: Total solar panels, Average soiling ratio, Requiring cleaning, Fleet performance ratio, Energy lost — with delta chips |
| **D-05** | Forgot-password copy | "Enter your email and we'll send you a reset link." / "Check your inbox" | One anonymous call, 204, sessions revoked | D9 flow: email + newPassword + confirmPassword; success copy "Password updated. All other sessions were signed out." |
| **D-06** | Prototype tour links | "Try incorrect credentials →", "View password-visible example →", "Preview save error and recovery →", "Click fields to explore prepared input examples." | — | Dropped (D7) |
| **D-07** | Notification preferences block in Settings | 3 toggles + description | `GET/PUT /settings/notifications` does not exist | Dropped (D8); block not rendered |
| **D-08** | Button radius | r12 (login/signup) vs r8 (forgot submit) | — | One `sc-button`: r12 primary, r8 small/secondary |
| **D-09** | Charts | Notebook PNG images dropped into cards | Pre-aggregated chart-ready payloads | Custom SVG chart components, no chart library |
| **D-10** | Workspace nav | Sidebar shows Dashboard / Upload dataset / Model evaluation / Settings (+ "Predictions" in the Settings frame only) | Routes for datasets, cleaning, predictions, forecast and loss assessment exist | Primary workspace nav exposes Dashboard, Upload dataset, **Datasets**, Model evaluation, **Cleaning recommendations**, **Predictions**, **Loss assessment**, **Forecast**, Settings. Dataset detail/audit and cleaning history remain contextual child routes. |
| **D-11** | "Mai Ebrahim · Settings" header link | Links to Settings | `GET /auth/me` → displayName | Header shows `{{user.displayName}} · Settings`, routes to /settings |
| **D-12** | Terms checkbox on signup | Toggle + "I agree to the Terms and Conditions" | No terms concept in the API | Keep as client-side gate (checkbox required to submit); label "Read Terms and Conditions" link points to a placeholder route or is omitted — decide in F2; **default: keep checkbox, drop the link** |
| **D-13** | Login "Remember me" | Not in the Figma login form | `rememberMe` on login (30d vs 1d refresh) | Add a "Remember me" toggle in the login options row (design has an options row with "Forgot password?"); default on? — default **off**; refresh 1 day |
| **D-14** | Soiling "confidence" | Not visualized | `points[].confidence` 0..1 | Show as a thin confidence bar under the soiling chart or a chip; never hide low-confidence data (docs: low-confidence days are excluded from KPI averages server-side, so the chart shows what's stored) |
| **D-15** | `soilingRatio` is derived | Presented as fact | D1-a proxy formula | UI copy must say "derived from performance ratio, weather-corrected" (docs/api/frontend-endpoints.md §8) |

## 4. Missing-from-Figma, must-still-design (frontend-owned layout work)

| Screen | Layout source |
|---|---|
| Cleaning recommendations | Ranked list: summary chips row (URGENT/SOON/MONITOR/OK + recoverable kWh) + table rows with band chip, panel/inverter/plant, soiling %, loss %, trend arrow, reason, recoverable kWh, acknowledge button; acknowledge dialog (date + note); history view reusing sc-table |
| Simulator (predictions) | Form card (7 weather fields + algorithm select + inverterCount) + result card (perInverterKw / stationTotalKw / model comparison table) |
| Loss assessment | Form card (actual kW + weather + algorithm) + result card (loss breakdown, PR, status badge, diagnosis, recommendation) |
| Forecast | Location + days + inverterCount form; daily cards; hourly curve via sc-line-chart; fallback notice when `source !== "open-meteo"` |
| Dataset audit result | AuditResponse renderer: summary metric row, inverter table (sortable, virtualized), daily trend chart |
| Datasets list | sc-table of uploads with status chips + actions (open, reprocess, delete) |

## 5. Things that will bite (frontend-endpoints.md §10, still true)

1. `inverterCount` has no default — send it.
2. Omitted weather numbers are `0` — send all seven fields, every time.
3. `plantId` is a string. Do not `parseInt`.
4. Algorithm ids: `gradient-boosting`, `xgboost`, `random-forest`, `linear-regression`.
5. Audit responses can be large (44 inverters + 60 daily points): render the table virtually, debounce the plant filter.
6. `availablePlants` can be empty: guard before rendering the select.
7. Analytics range ≤ 366 days; scatter caps at 5000 points, deterministic.
8. 429s: read `Retry-After`; key on status not `title`.
9. An invalid algorithm on predictions/loss/forecast is `400 validation_failed` with `errors.algorithm` — not `unknown_model`.
10. On password-reset 204, the current session (if any) is revoked server-side: clear local tokens.
