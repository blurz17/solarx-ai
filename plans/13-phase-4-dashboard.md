# Phase F4 · Dashboard — KPIs + the five charts

**Goal:** the product's heart: KPI row with deltas, soiling trend, distribution, quartiles, correlation, scatter — all data-driven from `/api/v2/analytics/*`, custom SVG charts.
**Depends on:** F3 (shell); F4 charts land with this phase.
**Exit criteria:** dashboard renders live data end-to-end (signup → demo workspace → upload demo CSV in a later phase or seeded data); empty states appear for a fresh workspace; charts match the design's card layout; type-safe against the wire shapes.

---

## TODO

### Dashboard store & data

- [x] **F4-01** `features/dashboard/dashboard-store.ts`: parallel loads of the six endpoints via `rxResource`/`resource` (kpis, soiling-trend, distribution, quartiles, correlation, scatter); each with its own status/error signal; reload action. Query params: default 30-day range, `bins=20`, `maxPoints=1000` scatter. Spec: params asserted, one failure doesn't kill the others.
- [x] **F4-02** Wire shapes → TypeScript models in `dashboard-model.ts` (exact camelCase fields from 03-backend-gap-analysis §2.3). Types are hand-written mirrors of the C# records — no codegen in this plan.
- [x] **F4-03** Range control: default last-30-days; date-range picker (two native date inputs) clamped to 366 days, error alert on violation; granularity toggle day/week on the trend chart.

### Charts (shared/charts — custom SVG, D-09)

- [x] **F4-04** Chart kernel: `scale-linear` + `scale-date` helpers, axis tick computation, path builders — pure functions in `shared/charts/chart-math.ts`. Specs: nice ticks, date ticks, min/max edge cases.
- [x] **F4-05** `sc-line-chart`: single series + optional band (p90); x date|hour; y label; hover tooltip (nearest point); token colors; empty state. Soiling date charts use the selected date domain and range-aware axis ticks so sparse observed dates are not stretched to fill the whole range. Spec: geometry snapshots and selected-domain alignment.
- [x] **F4-06** `sc-histogram`: bars from `bins[]`; axis labels with unit; stats line optional. Spec: bar count = bins length; zero-count bins render zero-height.
- [x] **F4-07** `sc-box-plot`: horizontal series per feature (quartiles + non-outlier whiskers and separately marked outlier dots); value labels aligned to their geometry, shared scale. Relative humidity is an accepted backend feature. Spec: one series = one group; whisker/outlier positions and labels.
- [x] **F4-08** `sc-heatmap`: n×n grid, blue-white-red ramp −1..+1, feature labels on both axes, rotated top labels, contrasting cell text, vertical gradient legend and cell tooltip. Spec: ramp math (−1, 0, +1 colors asserted).
- [x] **F4-09** `sc-scatter-plot`: points capped at ~2000 rendered nodes (deterministic slice), x/y axis labels, "sampled" note; tooltip (panelId, timestamp). Spec: cap behavior.

### Dashboard page

- [x] **F4-10** KPI row: five `sc-metric` cards with delta chips (▲/▼ + absolute + vs `periodDays`), soiling card sub-label "derived from performance ratio, weather-corrected" (D-15). Loading skeletons (pulse blocks) and per-card error state.
- [x] **F4-11** Soiling trend card: line chart + granularity control + confidence chip (D-14) + range re-query. API includes every selected-range bucket; empty buckets are null gaps and no confidence shadow is drawn.
- [x] **F4-12** Distribution card: feature select (irradiation / module temperature / hour of day — from the endpoint's accepted values) → re-query; histogram + stats footer.
- [x] **F4-13** Quartiles card: single-value feature select (default Irradiation) → re-query; box plot.
- [x] **F4-14** Correlation card: request all eight backend-supported features and render in returned order.
- [x] **F4-15** Scatter card: x/y selects (default irradiation → module temperature), re-query on change (debounced 300ms); sampled note.
- [x] **F4-16** Empty states: totalPanels === 0 → all cards show `sc-empty-state` with "Upload a dataset to see this chart" + CTA → /upload.
- [x] **F4-17** Page spec: dashboard renders with fixture data (Vitest + Testing Library, mock HttpClient), KPI deltas render, empty state renders.

**Phase exit:** live analytics render; charts readable at 390/834/1440; no chart library in `package.json`.
