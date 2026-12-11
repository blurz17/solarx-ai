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
- [x] **F4-05** `sc-line-chart`: single series + optional band (p90); x date|hour; y label; hover tooltip (nearest point); token colors; empty state. Spec: geometry snapshots for fixed input.
- [x] **F4-06** `sc-histogram`: bars from `bins[]`; axis labels with unit; stats line optional. Spec: bar count = bins length; zero-count bins render zero-height.
- [ ] **F4-07** `sc-box-plot`: horizontal series per feature (min/q1/median/q3/max + outlier dots); shared scale across series. Spec: one series = one group; outlier positions.
- [ ] **F4-08** `sc-heatmap`: n×n grid, diverging green ramp −1..+1, feature labels on both axes, cell tooltip. Spec: ramp math (−1, 0, +1 colors asserted).
- [ ] **F4-09** `sc-scatter-plot`: points capped at ~2000 rendered nodes (deterministic slice), x/y axis labels, "sampled" note; tooltip (panelId, timestamp). Spec: cap behavior.

### Dashboard page

- [ ] **F4-10** KPI row: five `sc-metric` cards with delta chips (▲/▼ + absolute + vs `periodDays`), soiling card sub-label "derived from performance ratio, weather-corrected" (D-15). Loading skeletons (pulse blocks) and per-card error state.
- [ ] **F4-11** Soiling trend card: line chart + band + granularity control + confidence chip (D-14) + range re-query.
- [ ] **F4-12** Distribution card: feature select (irradiation / module temperature / hour of day — from the endpoint's accepted values) → re-query; histogram + stats footer.
- [ ] **F4-13** Quartiles card: feature multi-select (default 3) → re-query; box plot.
- [ ] **F4-14** Correlation card: heatmap, feature order as returned.
- [ ] **F4-15** Scatter card: x/y selects (default irradiation → module temperature), re-query on change (debounced 300ms); sampled note.
- [ ] **F4-16** Empty states: totalPanels === 0 → all cards show `sc-empty-state` with "Upload a dataset to see this chart" + CTA → /upload.
- [ ] **F4-17** Page spec: dashboard renders with fixture data (Vitest + Testing Library, mock HttpClient), KPI deltas render, empty state renders.

**Phase exit:** live analytics render; charts readable at 390/834/1440; no chart library in `package.json`.
