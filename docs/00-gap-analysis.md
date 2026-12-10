# SolarX — gap analysis: what exists vs. what the design needs

Sources compared:
- **Code**: this repository (`solarx-ai-refactor-aspnet-migration`), read in full.
- **Design**: Figma file `Solar` — `https://www.figma.com/design/QiVVBL6YOpT3yZalMJmh8c/Solar?node-id=0-1&p=f` — 7 screens × Desktop / Tablet / Mobile, each with state variants, plus a clickable prototype.

---

## 0. Decisions

Settled by the user on 10 Dec 2026 (Telegram 87924687-87924689, with screenshots):

| # | Decision | Effect |
|---|---|---|
| **D1** | **Python / notebooks do not change.** "كود PYTHON NOTEBOOKS لن يتغير" | No retraining, no new model, no `ai-service` change. The soiling number is therefore **derived** from the existing model's output: `soilingRatio = clamp01(1 - performanceRatio)`, weather-corrected, per panel per day (phase 4 pins the formula). Option (b) — retrain for soiling — is off the table. |
| **D4** | **No mail system and no external integrations.** "بدلا من الربط ب mail system هيكون بس database check بسيط" / "ايوا مش عايزين تكامل خارجي" | No SMTP, no reset links, no verification codes, no alert delivery. Password change verifies the current password against the database. **D4 is closed.** |
| **D2b** | **OTP cancelled.** "هنلغي فكرة OTP" | No verification codes, no 2FA, no email-verified gate. Sign up yields a usable account immediately, matching the design's "Account created → Continue to dashboard". |
| **D7** | **Prototype preview links cancelled.** "الزراير دي" (screenshot: *Preview save error and recovery →*, *Preview input validation example →*) | Those two links are removed from the UI. Real error handling stays (a save can still fail); the demo links that only exist to tour the prototype do not. |
| **D8** | **Notification preferences cancelled** — now confirmed: "ايوا مش عايزين اشعارات" | Removes the settings section, the notification system and all delivery. The Cleaning recommendation *screen* stays; only its alerts/toggles go. |
| **D9** | **Anyone can reset any password, no auth.** "خلي اي حد يقدر يغير باسوووره مش محتاجين auth" | The Forgot password screen takes the email plus the new password twice and calls one anonymous endpoint. No approval, no token, no mail. This was put to him with the risk spelled out and he chose it: it is acceptable **for a demo only** and must be revisited before real users. `02-phase-1-identity.md` carries the debt marker. |

Still open, and needed before the phase that touches them:

| # | Question | Needed by |
|---|---|---|
| **D2** | Real accounts and tenancy, or one hardcoded demo account? The design shows Login, Sign up and a per-user workspace, which implies real identity. | phase 1 (first task) |
| **D3** | Database: PostgreSQL 16 + EF Core 10 assumed (SQLite for tests). Confirm or substitute. | phase 2 |
| **D5** | The dashboard charts are static notebook PNGs (histograms, box plots, correlation heatmap, scatter). Should they become live data-driven charts (phases 4 + 7 build this) or stay illustrative images? | phase 4 |
| **D6** | Frontend stack: keep React + inline styles + add `react-router-dom`, `recharts`, an auth context. Confirm, or nominate another stack. | phase 7 (and it shapes the auth token storage in phase 1) |

### 0.1 What the 10 Dec decisions cut, in numbers

| | Before | After | Saved |
|---|---|---|---|
| Tasks in `TODO.md` | 77 | 72 | 5 |
| API operations in `openapi.yaml` | 47 | 41 | 6 (notifications ×3, settings/notifications ×2, the reset-request endpoint) |
| Planned (not-yet-built) operations | 37 | 31 | 6 |
| Phases | 8 | 8 | 0 (phase 1 and phase 5 shrink; no phase disappears) |
| Database tables | 19 | 17 | `notifications` and the notification columns in `user_settings`; no reset-token or reset-request table either |
| Background jobs | 3 | 2 | the threshold/notification evaluation job |
| External integrations | 4 | 3 | outbound email (SMTP/provider) — the riskiest one to set up and operate |

Removed outright: `GET/PUT /settings/notifications`, `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all`, email verification, OTP/2FA, the two prototype preview links, the whole mail integration, and the admin-approval step on password reset.

Password reset stayed, in its simplest form: one anonymous endpoint, `POST /auth/password-reset` (email + new password twice). It replaced both the emailed-token design and the admin-approved draft. It is the one knowingly weak point in the API and is marked as such.

## 1. What exists today (verified in code)

### 1.1 Public API — 8 routes, all stateless

| Method | Path | Body / query | Returns |
|---|---|---|---|
| POST | `/api/v2/predictions` | `{ weather{...}, algorithm?, inverterCount }` | per-inverter kW, station total, all-model comparison, derived features |
| POST | `/api/v2/loss-assessments` | `{ actualAcPowerKw, weather{...}, algorithm? }` | actual vs expected, loss kW/%, performance ratio, status code+label, diagnosis, recommendation |
| GET | `/api/v2/audits/demo` | `?algorithm=&plantId=` | fleet audit over bundled `test.csv` |
| POST | `/api/v2/audits` | `multipart/form-data`: `file` (.csv, ≤10 MB), `algorithm?` | same audit shape for an uploaded CSV |
| GET | `/api/v2/forecasts` | `?latitude&longitude&days 1..7&inverterCount 1..500&algorithm` | hourly + daily forecast from Open-Meteo |
| GET | `/api/v2/models` | – | default algorithm, catalogue, benchmarks, feature importances |
| GET | `/health`, `/api/v2/health` | – | status, version, models loaded, algorithms available |
| GET | `/health/live`, `/health/ready` | – | liveness / readiness |

Cross-cutting, already done well: camelCase JSON, RFC 7807 `ProblemDetails`, FluentValidation with real numeric ranges, CORS policy from config, OpenAPI + Scalar in Development only, exception middleware, static hosting of `frontend/dist` when present.

`AuditResponse` gives: `availablePlants`, `summary{activeReadings, inverterCount, averageActualKw, averageExpectedKw, averageLossKw, fleetPerformanceRatio, daytimeOutageReadings, healthy/warning/criticalInverters}`, `inverters[]` (per `plantId`+`sourceKey`: readings, actual/expected/loss kW, performance ratio, outage count, status, recommendation), and `dailyTrend[]`.

### 1.2 Business logic that already exists (reusable)

- `LossPolicy` — loss %, performance ratio, status thresholds, diagnosis and recommendation text. **This is the seed of the cleaning recommendation engine** (phase 5): it already says "schedule panel washing" for the warning band.
- `InverterHealthPolicy` — per-inverter healthy/warning/critical classification + recommendation string.
- Fleet aggregation and `dailyTrend` computation in `SolarX.Application/Audits`.
- CSV ingestion (`SolarX.Infrastructure/Csv`) with case-insensitive column aliases, three required columns (`DATE_TIME`, `AC_POWER`, `IRRADIATION`) and sensible defaults for the rest.
- Weather/forecast client with timezone handling.
- `ModelCatalog` + `ModelFeatureNames` — four algorithms, feature list, benchmark metrics, feature importances.
- Test suites: Domain, Application, Api.IntegrationTests, golden fixtures, parity harness against the Python service.

### 1.3 Frontend that exists

5 tab pages, no routes: `SimulatorPage` (power simulator), `LossAuditPage` (CSV loss audit), `ForecastPage`, `BenchmarksPage`, `DocsPage`. One `Header` with tab buttons and a backend-online pill. `services/solarApi.js` is the single API client. No login, no persistence, no settings, no upload-progress model beyond a spinner.

### 1.4 What is genuinely absent

No database. No users, sessions, roles, or tenancy. No email. No file storage (uploads are parsed in memory and discarded). No async jobs or status polling. No history (you cannot ask "what did the fleet look like last Tuesday"). No soiling metric. No panel-level registry. No cleaning schedule. No notification delivery. No audit trail. No per-workspace settings.

---

## 2. What the design requires, screen by screen

### 01 · Login — Desktop / Tablet / Mobile
States in the file: `valid`, `required fields`, `invalid email`, `incorrect credentials`, `password visible`, `submitting`, `server error`, focus.
Content: brand split-screen, email, password with **Show** toggle, **Log In**, **Forgot password?**, **Create an account**, helper text "Click fields to explore prepared input examples".
The **Forgot password?** link leads to the one-step reset screen (D9).
Needs: `POST /auth/login` returning a session/token; a stable error code for wrong credentials vs. validation; rate limiting; the "Show" toggle is pure UI.

### 02 · Sign up — Desktop / Tablet / Mobile
States: `valid`, `required fields`, `invalid email`, `submitting`, `server error`, success screen **"Account created"** → **Continue to dashboard**.
Needs: `POST /auth/register` with password policy, duplicate-email conflict (409), and the success transition.

### 03 · Forgot password — Desktop / Tablet / Mobile
States in the file: `valid`, `required`, `submitting`, `success`, `server error`. The prototype itself says "No email is sent by this prototype."
Kept in scope, rebuilt without mail (D9): one step — the email, then the new password twice, done. No reset link, no approval. Copy that mentions a reset link must be replaced. Needs `POST /auth/password-reset` and nothing else.

### 04 · Dashboard — Desktop / Tablet / Mobile
- KPI row: **Total solar panels**, **Average soiling ratio**, **Requiring cleaning**.
- **Soiling level chart** (soiling over time).
- **"Soiling and environment"** panel: histograms (irradiation, module temperature, hour of day), **Quartiles & Outliers** box plots, **Correlation heatmap**, scatter plots (Irradiation vs AC_POWER, Module temperature vs AC_POWER, Open-Meteo vs on-site ambient).
- Nav items visible: Upload dataset, Cleaning recommendation, Predictions, Model evaluation, Settings.
Needs: a panel/inverter registry, stored time series, and aggregation endpoints (KPIs, soiling trend, distribution stats, correlation matrix, scatter samples). None of this exists. The static PNGs in the design must become real series.

### 05 · Upload dataset — Desktop / Tablet / Mobile
- Flow copy: **Validate file → Review data checks → Process dataset → View predictions**.
- States: `no file selected`, `selected file`, `uploading`, `uploaded`, `validating`, `validated`, `upload failed`, `too large`, `unsupported format`.
- Copy: "Required columns and value rules must match the actual dataset and ML model." / "If a check fails, you'll see what went wrong and how to fix it. Your results will not be generated until the dataset passes validation." / "Demo limit: 20 MB per file" / a **Demo disclosure** block.
Needs: async job with a **check report** (per-check pass/fail + fix hint), 20 MB limit (today 10 MB, CSV only), a stored dataset record, and status polling. Today the endpoint is synchronous, returns one audit result, and reports only three hard errors.

### 06 · 08 · Model evaluation — Desktop / Tablet / Mobile
Model cards (Gradient Boosting, XGBoost) with **"Awaiting configured model"** empty state; "Illustrative data only. No live model or backend is connected."
Needs: `GET /models` already returns benchmarks + importances (good). Missing: per-workspace **model selection/activation**, a "configured model" concept, and metrics scoped to the workspace's own dataset.

### 09 · Settings — Desktop / Tablet / Mobile
Sections visible: **Profile information** (fields incl. email), **Change password** ("Leave these fields empty to keep your current password", current + new pair, Show toggles), **Notification preferences** (three toggles), **Workspace** (`DEMO SOLAR FARM`, "Sample account details for this demo workspace"), **Save changes** with `saving` + save-error states, plus two prototype-only links (*Preview save error and recovery*, *Preview input validation example*). Copy: "Changes are saved only in this prepared prototype flow."
Needs: `GET/PUT /settings/profile`, `POST /auth/change-password` (DB check), `GET /workspaces/current`, and real persistence.
**Cancelled (D8):** the Notification preferences section. **Cancelled (D7):** the two Preview links. Save-error handling stays as real error handling.

### Cleaning recommendation (nav entry, "Soiling and environment", `Frame 12`, `Frame 17`)
The prototype links to a Cleaning recommendation view from Upload dataset and Settings. Design content is thin, but the intent is clear: rank panels/inverters by cleaning need, show the reason, and let the user plan the wash.
Needs: a recommendation engine over stored loss/PR data + a ranked endpoint + a schedule/acknowledge action (phase 5).

### Cross-cutting design facts worth knowing
- Every screen ships Desktop / Tablet / Mobile, so the API cannot assume a single viewport-specific payload; chart endpoints should accept a resolution/window parameter.
- The prototype is explicitly a **mock**: "Illustrative data only. No live model or backend is connected" and "Changes are saved only in this prepared prototype flow." So the API contract is ours to define — the design does not constrain field names.
- Design language is a marketing-grade brand split-screen on auth screens; that is frontend work only.

---

## 3. Coverage matrix

| Capability the design shows | Today | Gap size | Phase |
|---|---|---|---|
| Login / logout / session | none | large | 1 |
| Sign up | none | medium | 1 |
| Forgot password (anonymous reset, demo-only) | none | small | 1 |
| User profile read/write | none | small | 6 |
| Change password (DB check, no mail) | none | small | 1 (logic) / 6 (UI) |
| Workspace (tenant) | none | medium | 2 |
| Panel / inverter registry | implicit in CSV rows | medium | 2 |
| Dataset upload with check report | sync parse, 3 hard errors | large | 3 |
| Upload progress / job status | none | medium | 3 |
| Stored history (readings, audits, predictions) | none | large | 2 |
| Dashboard KPIs (panels, avg soiling ratio, requiring cleaning) | none | large | 4 |
| Soiling time series | none (text only) | large | 4 |
| Distribution / correlation / scatter analytics | none (only in notebooks) | large | 4 |
| Model catalogue + benchmarks | **exists** (`GET /models`) | small | 6 (workspace scoping) |
| Model activation per workspace | none | medium | 6 |
| Cleaning recommendations | text strings inside loss/audit | medium | 5 |
| Notification threshold + toggles | none | **cancelled (D8)** | – |
| Power prediction, loss assessment, forecast | **exists** | none | – |
| Auth on existing endpoints | none (open) | medium | 1 (protect) |
| Audit trail / who did what | none | small | 2 |

Rough shape of the work: the ML core is done and is the easy part. Everything the design actually shows around it — identity, storage, the dataset pipeline, the analytics surface, the recommendation layer — does not exist yet. That is why the plan is phased by capability rather than by screen.

---

## 4. Risks

1. ~~**D1 unresolved** poisons phases 3-5~~ — settled: notebooks frozen, soiling is derived. The residual risk is that a derived soiling ratio is a proxy, and the UI must say so (phase 4 owns the wording).
2. **Chart fidelity**: the design's charts are notebook output. Reproducing them as live series means defining aggregation semantics (window, resampling, which panels count). Phase 4 pins this down; do not let the frontend invent it.
3. **Demo vs. real tenancy**: the design mixes "DEMO WORKSPACE" copy with per-user settings. Decide whether every user gets a seeded demo workspace on sign-up (recommended: yes, seeded from `data/processed/test.csv`).
4. **CSV contract drift**: the design says "Required columns and value rules must match the actual dataset and ML model". The current reader only hard-requires 3 columns and defaults the rest, so a file can pass the API and still produce poor predictions. Phase 3's check report must surface defaults explicitly.
5. **Protecting v2**: adding auth will break the current React app unless the frontend is wired in the same phase or the endpoints stay anonymous with an opt-in `[Authorize]` policy. Phase 1 states the rule.
