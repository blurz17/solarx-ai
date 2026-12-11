# SolarClean AI — Angular Frontend Implementation Plan

**Repo:** `G:\solarx-ai` · **Branch:** `frontend-implementation` · **Workspace folder:** `frontend-ng/`
**Angular 22.3** (standalone, signals, zoneless, strict, SCSS, prefix `sc`) · **Date drafted:** 2026-12-11
**Design source:** Figma "Solar" (file `QiVVBL6YOpT3yZalMJmh8c`) · **API source of truth:** `docs/api/openapi.yaml` + live controllers in `src/SolarX.Api/`

> **Read this file first.** It is the map of the map. Everything else in `plans/` is a deep-dive.

---

## 0. Ground rules (binding; inherited from the repo contract)

1. **The API is the product.** The Figma file is a wish; the backend contract is reality. Where they disagree, the plan follows the API and the divergence is recorded in `03-backend-gap-analysis.md`.
2. **D6 (revised 2026-12-11, user decision):** the Angular frontend now lives **in this repo** under `frontend-ng/`. The old React app in `frontend/` remains untouched reference. This revision is recorded in the repo docs as task **F1-01** before any screen code lands.
3. **Do not fake states.** Every designed UI state must be reachable from a real API response (`docs/api/frontend-endpoints.md` §5). If a design state has no API mapping, it is CUT, not faked.
4. **D7 — prototype tour affordances are cancelled.** No "Try incorrect credentials →", no "Preview save error and recovery →", no "Click fields to explore prepared input examples." Real error handling stays.
5. **D8 — notification preferences are cancelled.** The Settings screen loses its notification block entirely. No bell icon, no toggles, no notification service.
6. **D9 — password reset is one anonymous call.** `POST /auth/password-reset` `{email, newPassword, confirmPassword}` → 204. The Figma's "reset link / check your inbox" flow is replaced: unknown email → 404 `not_found` → the screen shows **"Email doesn't exist. Contact admin."** with a Back button. Do not add a verification step client-side.
7. **Signup → dashboard:** after `POST /auth/register` 201, the client silently calls `POST /auth/login` with the just-typed credentials (no API change) — decision 2026-12-11.
8. **Wire format is frozen.** camelCase JSON, RFC 7807 ProblemDetails errors, uppercase status codes, `yyyy-MM-dd` dates, ISO-8601 instants. Switch on `title` (the machine-readable code), never on `detail`.
9. **Task IDs rule commits.** Commit format `feat(frontend): login screen states [F2-04]` (mirrors the repo convention `feat(auth): login endpoint [P1-04]`). Tick the task in the plan file in the same commit as the code.
10. **Angular conventions:** standalone components, signals for state, `OnPush` change detection, `input()`/`output()` function API, SCSS with design tokens, zoneless change detection, strict templates. File naming follows the 2025 style guide (`app.ts`, `login-page.ts` / `login-page.html` / `login-page.scss`, selector prefix `sc-`).

---

## 1. What the backend actually serves (audit result)

31 implemented routes under `/api/v2`, all marked `x-solarx-status: implemented` in openapi.yaml. Complete wire shapes are in `03-backend-gap-analysis.md`.

| Area | Endpoints (implemented) |
|---|---|
| Auth | register, login, refresh, logout, me, change-password, password-reset (anonymous) |
| Datasets | POST (multipart, 20 MB, CSV only), list, detail, preview, process, reprocess, delete, dataset audit |
| Analytics | kpis, soiling-trend, distribution, quartiles, correlation, scatter |
| Recommendations | cleaning list, acknowledge, history |
| Workspaces | current, current/model (GET/PUT), current/evaluation |
| Settings | profile GET/PUT |
| Live engine | predictions, loss-assessments, audits/demo, forecasts, models, health×3 |
| Fleet structure | plants, plants/{plantId}/inverters |

### Surprising bits (from the live contracts, not the docs)

- **Cleaning recommendations are LIVE** (`RecommendationsContracts.cs`): ranked list with bands URGENT/SOON/MONITOR/OK, acknowledge-with-note, history. Phase 5 was declared out-of-scope in TODO.md, but the code and openapi entry exist and are implemented. The Figma has **no screens 06/07** — the numbering gap suggests the designer dropped it. → Build the Cleaning screen from the contract. Divergence D-02.
- **Workspace evaluation** returns per-workspace metrics (MAE/RMSE/R²/MAPE + samples) + compact benchmarks with `isActive` + feature importances. This replaces the Figma Model-evaluation screen's static "train/val : x/y" pairs with real data. Divergence D-03.
- **Soiling trend** returns `{granularity, points[]{date, averageSoilingRatio, p90SoilingRatio, panelsRequiringCleaning, confidence}}` — richer than the Figma's notebook-image charts.
- **KPIs** carry deltas (averageSoilingRatio Δ, panelsRequiringCleaning Δ, periodDays). The Figma metric cards show notebook-era placeholder text ("The Shape of Data :", "(136476,29)", "Missing values", "in 4 rows") — replaced by real KPI labels. Divergence D-04.
- **Settings profile** returns `displayName, email, timezone, locale` — the Figma "Profile information" card shows Full name + Email, which matches; the workspace card uses `GET /workspaces/current` `{id, name, isDemo, plan, panelCount, plantCount, createdAt}`.

---

## 2. Screen inventory & verdicts

117 frames in the Figma file. Per-screen specs live in `05-screen-specs.md`; summary verdicts:

| Figma screen | Verdict | Notes |
|---|---|---|
| 01 Login (+7 states) | **BUILD** | All 7 states map to real responses (validation 400, invalid_credentials 401, lockout 429, submitting) |
| 02 Sign up (+5 states) | **BUILD** | register 201 → silent login → dashboard; email_taken 409 |
| 03 Forgot password (+5 states) | **BUILD (D9-modified)** | One anonymous call; "reset link" copy replaced |
| 04 Dashboard | **BUILD (data-driven)** | KPI cards, soiling line, histogram, box plots, heatmap, scatter — all live endpoints. Notebook PNG placeholders replaced. |
| 05 Upload dataset (+10 states) | **BUILD** | POST datasets → poll → checks → preview → process → audit. 10 Figma states map 1:1 to the state machine. |
| 08 Model evaluation | **BUILD (data-driven)** | Workspace evaluation + models + workspace model GET/PUT. Static benchmark cards get real values. |
| 09 Settings | **BUILD (D8-modified)** | Profile GET/PUT, change-password, workspace card. Notification block REMOVED. |
| "Soiling and environment" (orphan 1:362) | **FOLD INTO DASHBOARD** | It is the dashboard's chart-card content (814×857), not a screen. |
| "Frame 12" (1:7219) | **REUSE** | Tablet-column fragment of the Upload page (814×1667). |
| "Frame 17" (1:7220) | **REUSE** | Scatter-section variants (834×2484); feeds the scatter card. |

**Backend screens with no Figma design at all** (live endpoints, React-reference flows): predictions/simulator, loss-assessment single, forecast, dataset audit results, cleaning recommendations. Divergence D-01: build them from the contract using the design system; layout from the established card/list/metric patterns.

### Divergences (full detail in `03-backend-gap-analysis.md`)

| ID | Topic | Resolution |
|---|---|---|
| D-01 | No Figma screens for cleaning, predictions, forecast, loss-audit, audit results | Build from contract + design system, consistent card/list patterns |
| D-02 | Cleaning endpoints live although phase 5 "out of scope" | Build the screen; TODO.md phases stay untouched (frontend-only work) |
| D-03 | Model-eval static "train/val" pairs vs live evaluation payload | Use live payload; Figma layout only as visual reference |
| D-04 | Dashboard metric placeholders ("Shape of Data") | Replace with real KPI labels + delta chips |
| D-05 | Figma Forgot-password "reset link" copy | D9 flow: email + newPassword + confirmPassword |
| D-06 | Prototype tour links | Dropped (D7) |
| D-07 | Notification preferences block | Dropped (D8) |
| D-08 | Button radius 12 (login/signup) vs 8 (forgot) | One button component: r12 primary, r8 small/secondary |
| D-09 | Chart library vs custom SVG | Custom SVG chart components; no chart dependency (revisit with justification if richer interaction is needed) |

---

## 3. Architecture at a glance (detail in `04-architecture.md`)

```
frontend-ng/src/app/
├─ core/               # singletons, imported once in app config
│   ├─ auth/           # auth store (signals), auth.service, refresh interceptor, guards
│   ├─ http/           # apiConfig (base URL), ProblemDetails parser, typed error model
│   └─ util/           # date/number formatting helpers (yyyy-MM-dd, kW/kWh, ratios)
├─ shared/             # reusable, feature-agnostic building blocks
│   ├─ ui/             # sc-input, sc-button, sc-card, sc-alert, sc-toggle, sc-chip, sc-table, sc-spinner
│   ├─ charts/         # sc-line-chart, sc-histogram, sc-box-plot, sc-heatmap, sc-scatter-plot (custom SVG)
│   └─ layout/         # auth-shell (split brand panel), app-shell (header+sidebar), page-heading
├─ features/           # lazy-loaded feature folders (one per nav destination)
│   ├─ auth/           # login, signup, forgot-password (states per 05-screen-specs)
│   ├─ dashboard/
│   ├─ datasets/       # upload wizard + checks + preview + process monitor + audit result
│   ├─ models/         # model evaluation
│   ├─ cleaning/
│   ├─ predictions/    # simulator + loss assessment
│   └─ forecast/
└─ app.routes.ts       # authGuard / inverseAuthGuard, lazy LoadableComponent routes
```

Layer rules (enforced in review, not by lint): `features/` may import from `shared/` and `core/`; `shared/` may import from `core` *tokens only* (SCSS), never feature code; `core/` imports nothing from features/shared components. Feature-to-feature imports are forbidden — cross-feature navigation happens via routes and router parameters.

---

## 4. The phases

Full TODO lists live in `10-phase-*.md` files (one per phase). Order matters: foundations → auth → shell → dashboard → upload → models → settings → cleaning → engine screens → responsive & a11y → hardening.

| Phase | Folder | Delivers | Depends on |
|---|---|---|---|
| F1 | `10-phase-1-foundations.md` | Design tokens, app config, API client core, problem-details parser, brand assets (SVG logo), stub routes | — |
| F2 | `11-phase-2-auth.md` | Login, signup, forgot-password; token store, guards, refresh interceptor; all Figma states wired to real codes | F1 |
| F3 | `12-phase-3-app-shell.md` | Application header, sidebar nav, page heading, workspace chip, logout, responsive drawer | F2 |
| F4 | `13-phase-4-dashboard.md` | KPI cards with deltas, soiling-trend line, distribution histogram, quartiles box plots, correlation heatmap, scatter; empty/loading/error card states | F3, F4-charts |
| F5 | `14-phase-5-upload.md` | Upload wizard (3 steps), 10-state machine, checks table, preview table, process monitor, audit result view | F3 |
| F6 | `15-phase-6-models.md` | Model evaluation: workspace metrics, benchmark table, active-model selector, feature importances | F3 |
| F7 | `16-phase-7-settings.md` | Profile card, change-password card, workspace card; saving/success/error/invalid states | F3 |
| F8 | `17-phase-8-cleaning.md` | Cleaning recommendations: ranked list, band filters, acknowledge dialog, history | F3 |
| F9 | `18-phase-9-engine.md` | Simulator (predictions), single loss-assessment, forecast (charts from hourly curve), demo-audit entry | F3 |
| F10 | `19-phase-10-responsive-a11y.md` | Tablet 834 / mobile 390 passes over all screens; focus states, keyboard nav, contrast, aria | F2–F9 |
| F11 | `20-phase-11-hardening.md` | Route titles, 404, error boundaries, unit tests for services/stores, production build, docs sync | all |

Phases F1–F3 form the vertical slice that proves the whole pipeline (design system → API wiring → auth → shell). After F3, phases can run in any order; the plan's order is the recommended build order (dashboard first because it is the product's heart and validates the chart library decision).

---

## 5. File index

| File | Purpose |
|---|---|
| `00-README.md` | This file — ground rules, inventory, phase overview |
| `01-design-system.md` | All tokens, typography, components, spacing, iconography extracted from Figma |
| `02-screen-flow.md` | Route map, navigation flows, state machines per screen |
| `03-backend-gap-analysis.md` | Every endpoint's wire shape + every Figma↔backend divergence, with resolutions |
| `04-architecture.md` | Folder structure, layering rules, state management, chart strategy, testing strategy |
| `05-screen-specs.md` | Screen-by-screen build spec: layout, data sources, states, edge cases |
| `10`–`20-phase-*.md` | Per-phase TODO lists (the checkboxes you tick in the same commit as the code) |
| `21-task-index.md` | Every task ID in one lookup table |

The plan set is self-contained: a developer (human or agent) with only this repo can implement the frontend without opening Figma.
