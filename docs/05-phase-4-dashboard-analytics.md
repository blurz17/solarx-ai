# Phase 4 — Dashboard analytics

**Goal:** serve the numbers and series the dashboard draws: the three KPIs, the soiling level chart, and the "Soiling and environment" panel (histograms, box plots, correlation heatmap, scatter plots).
**Prereqs:** phase 3 (processed datasets, stored readings). **Blocks:** phase 5 (recommendations read the soiling series).

## The one hard decision in this phase: what is "soiling ratio"?

The trained model predicts `AC_POWER` from weather only. It has never seen a soiling label, and `data/` has none. So a soiling number must be **derived**, and the derivation must be written down honestly.

**Formula (D1-a, the recommended path):**

```
expected_kw(t) = model(weather(t))                     # weather-only expectation
pr(t)          = actual_kw(t) / expected_kw(t)          # performance ratio, clamped to [0, 1.5]
soiling_ratio(day) = clamp01(1 - weighted_mean(pr over daytime readings of that day))
confidence(day)    = min(1, daytimeReadings / 48) * (1 - cloudCoverPenalty) * (1 - outagePenalty)
```

The 48-reading divisor reflects the bundled/uploaded data's 30-minute cadence. More frequent
readings are allowed; the `min(1, ...)` term caps the coverage contribution at a full day.
`cloudCoverPenalty` is the share of daytime readings with cloud cover at least 60%;
`outagePenalty` is the share classified as outages. Both shares are clamped to `[0, 1]`.

Rules:
- Only daytime readings (`irradiation > 0.05`) count.
- Days with `confidence < 0.5` are stored but excluded from KPI averages.
- Outage readings (`actual <= 1.0 kW` while `expected > 0`) are excluded — the shared 1.0 kW deadband treats small residual output as effectively off, and keeps soiling aligned with the existing loss/audit classification. An inverter that is off is not a dirty panel.
- Anything above the `LossPolicy` critical band is flagged `suspect` and excluded from the average (a 90% "soiling" day is a broken sensor, not dirt).

State this in the code comment, in `docs/api/frontend-endpoints.md`, and in the UI copy ("derived from performance ratio, weather-corrected"). If the user later gets a soiling sensor dataset, only the formula body changes.

## Tables

```
daily_panel_soiling(workspace_id, panel_id, inverter_id, date, readings, expected_kwh, actual_kwh,
                    pr, soiling_ratio, confidence, suspect bool, computed_at,
                    PK(workspace_id, panel_id, date))
```
Written by the phase-3 processing worker (and a backfill job for datasets processed earlier). Indexed by `(workspace_id, date)`.

## Endpoints

```http
GET /api/v2/analytics/kpis?from=&to=&plantId=
200 {
  "totalPanels": 44,
  "averageSoilingRatio": 0.082,
  "panelsRequiringCleaning": 12,
  "fleetPerformanceRatio": 0.918,
  "energyLostKwh": 1840.5,
  "lastUpdated": "2026-12-10T00:00:00Z",
  "deltas": { "averageSoilingRatio": +0.006, "panelsRequiringCleaning": -2, "periodDays": 30 }
}

GET /api/v2/analytics/soiling-trend?from=&to=&granularity=day|week&panelId=&plantId=
200 { "granularity": "day", "points": [ { "date": "2026-11-01", "averageSoilingRatio": 0.07,
         "p90SoilingRatio": 0.11, "panelsRequiringCleaning": 9, "confidence": 0.86 } ] }

The trend contains only dates/buckets with persisted daily panel-soiling observations; missing days are
not synthesized as zero. The chart keeps the selected `from`/`to` as its horizontal domain, so sparse
observations remain at their actual dates. For weekly aggregation, a partial first week is labeled
with the selected `from` date rather than a date before the selected range.

GET /api/v2/analytics/distribution?feature=irradiation|moduleTemperature|ambientTemperature|hour&bins=20&from=&to=
200 { "feature": "irradiation", "unit": "kW/m2", "bins": [ { "from": 0, "to": 0.075, "count": 412 } ],
      "stats": { "min": 0, "max": 1.1, "mean": 0.42, "median": 0.39, "count": 9922 } }

GET /api/v2/analytics/quartiles?features=irradiation,moduleTemperature,ambientTemperature,relativeHumidity,tempDiff,cloudCover,windSpeed
200 { "series": [ { "feature": "irradiation", "min": 0, "whiskerMin": 0, "q1": 0.11, "median": 0.41,
        "q3": 0.72, "whiskerMax": 1.09, "max": 1.12, "outliers": [1.11, 1.12] } ] }

GET /api/v2/analytics/correlation?features=irradiation,ambientTemperature,moduleTemperature,relativeHumidity,tempDiff,cloudCover,windSpeed,acPower&from=&to=
200 { "features": [...], "matrix": [[1, 0.86, ...], ...] }        # Pearson, symmetric, 1.0 diagonal

GET /api/v2/analytics/scatter?x=irradiation&y=acPower&maxPoints=1000&from=&to=
200 { "x": "irradiation", "y": "acPower", "totalPoints": 9922, "sampled": true,
      "points": [ { "x": 0.31, "y": 118.4, "panelId": "...", "timestamp": "..." } ] }
```

All analytics endpoints: `[Authorize]`, workspace-scoped (never trust a `workspaceId` from the client), `from`/`to` default to the last 30 days, max range 366 days, `400` when `from > to` or a feature name is unknown (list the allowed names in the error detail).

## Sampling and caching

- Scatter: deterministic stride sampling (`every ceil(n/maxPoints)` row, ordered by timestamp) so two calls with the same params return the same points. Document it; the frontend must not assume randomness.
- Cache each response for 60 s keyed by `(workspaceId, endpoint, params, datasetVersion)`. Invalidate on `processed`.
- Quartiles and non-outlier whisker endpoints are computed in SQL (`percentile_cont` and the 1.5×IQR rule). Outliers are returned separately from whisker endpoints. Relative humidity is supported as a box-plot feature. Tests run the same query against PostgreSQL, so there is no second code path.

## Tasks

P4-01 … P4-10 in `TODO.md`.

## Acceptance

- A hand-computed fixture: 10 readings with a known PR produces the documented `soiling_ratio` (assert in a unit test, not just "it returns a number").
- The three KPI numbers match what the frontend computes from `soiling-trend` for the same window (no drift between KPI and chart).
- Correlation matrix is symmetric with a 1.0 diagonal; box-plot quartiles match `percentile_cont` for a seeded set.
- Box-plot response includes `whiskerMin`/`whiskerMax` for non-outlier endpoints, with absolute `min`/`max` and outlier values retained separately.
- Empty workspace returns zeros and empty arrays, not 404s.
- p95 latency < 400 ms on the demo dataset (9,922 readings) with the cache warm.

## Out of scope

Forecast-driven analytics, per-string breakdowns, anomaly detection, PDF export. Weather-vs-soiling attribution beyond the proxy (needs real soiling data).
