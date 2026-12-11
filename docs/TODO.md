# SolarX — master to-do list

One line per task. Tick it in the same commit as the code. If you stop mid-task, leave it unticked and append `— BLOCKED: <reason>`.
Task IDs are stable; reference them in commits (`feat(auth): login endpoint [P1-04]`) and in code comments.

> **Phase F (frontend) added 11 Dec 2026 — D6 revised:** the Angular product UI is now built in this repo under `frontend-ng/`. The full multi-phase plan and per-task detail live in `plans/` (`00-README.md` overview, `10`–`20-phase-*.md` TODO lists, `21-task-index.md`). The block below tracks the phases only at a summary level; tick the detailed tasks in the `plans/` phase files, in the same commit as the code.

Phase files: `01-phase-0-*` … `08-phase-7-*`, plus `plans/10-phase-1-*` … `plans/20-phase-11-*` for the frontend. Read only the phase you are working on.

**Scope (course submission):** phases 1–4 are built. Phase 5 and phase 6 are out of scope and marked below. Phase 7 is reduced to deployment and the Angular contract documentation.

---

## Phase 0 — Contract and decisions

- [x] **P0-01** Recorded D2, D3, D5 and D6 in `00-gap-analysis.md` §0; no decision is open. D1, D2b, D4, D7, D8 and D9 were already settled (10 Dec 2026).
- [x] **P0-02** `docs/api/openapi.yaml` is the contract of record; CI runs Redocly lint (`docs/api/redocly.yaml`) on every push and PR, failing on invalid YAML, unresolved refs, missing/duplicate `operationId`s and missing summaries.
- [x] **P0-03** CI runs `dotnet restore/build/test` and executes `tests/golden/verify.py` against a live Python + API stack on every push and PR. `scripts/check-golden-changes.ps1` fails any fixture edit without a `contract-change:` line in the commit body; it compares against `origin/main` and falls back to the nearest shared base when histories are unrelated.
- [x] **P0-04** `docs/api/errors.md` documents every `Error.Code` → HTTP status from `ApiControllerBase.FromError`, the framework-generated 400/413/415/500/503 responses, and the planned `invalid_credentials`, `token_expired`, `invalid_current_password`, `email_taken`, `unknown_model`, `dataset_invalid`, `payload_too_large` and `unsupported_media_type` codes plus 429 rate limiting. Linked from `README.md`, `AGENTS.md` and the frontend guide.
- [x] **P0-05** `scripts/check-openapi-coverage.ps1` reads the controller route attributes and fails unless every route is in `openapi.yaml` with `x-solarx-status: implemented` (and the reverse: no implemented operation without a controller). The two missing health aliases (`/api/v2/health/live`, `/api/v2/health/ready`) are now in the spec. Wired into CI.
- [x] **P0-06** `CONTRIBUTING.md` defines the branch convention (`phase-2/p2-05-persist-audits`), commit format, the local CI checks and the no-push-to-main rule. `.github/pull_request_template.md` asks for what changed, phase + task IDs, contract change y/n, test evidence and the repo guardrails.

## Phase 1 — Identity, sessions, password

- [x] **P1-01** Add `User` entity + store (email unique, normalized, password hash via `PasswordHasher<T>`, `createdAt`, `lastLoginAt`, `isActive`). No `emailVerified` column: there is no verification step.
- [x] **P1-02** Add refresh-session table (`refresh_tokens`: hashed token, userId, expiry, revokedAt, deviceLabel, ip).
- [x] **P1-03** `POST /api/v2/auth/register` — email + password, password policy, 409 on duplicate, 201 with user summary (no auto-login unless decided).
- [x] **P1-04** `POST /api/v2/auth/login` - access token (JWT, 15 min) + refresh token (30 days with `rememberMe`, otherwise 1 day; rotating), `invalid_credentials` 401 code distinct from validation 400, lockout after 5 failures for 15 minutes.
- [x] **P1-05** `POST /api/v2/auth/refresh` and `POST /api/v2/auth/logout` (revoke one session / all sessions).
- [x] **P1-06** `GET /api/v2/auth/me` - id, email, display name, workspace id, roles.
- [x] **P1-08** `POST /api/v2/auth/password-reset` — anonymous by the user's explicit decision: email + new password + confirm, `204` on success with all sessions revoked, `404 not_found` for an unknown email, `400` on mismatch or policy failure. Rate limit 5/hour/email + 20/hour/IP and log every attempt. Put `// SECURITY-DEBT(D9):` on the action pointing at `02-phase-1-identity.md`.
- [x] **P1-09** `POST /api/v2/auth/change-password` — verify the current password against the database (no mail, no tokens), revoke other sessions; an empty body is a `204` no-op; wrong current password → `400 invalid_current_password`.
- [x] **P1-10** Auth policies: `[Authorize]` on every new endpoint from phase 2 onward; existing v2 endpoints stay anonymous until **P7-07** flips them. JwtBearer + authorization middleware are wired; change-password and `/auth/me` already carry `[Authorize]`.
- [x] **P1-11** Rate limiting on `/auth/login` (10 / 5 min / IP, 5 / 15 min / email) and on `/auth/password-reset` (5 / hour / email, 20 / hour / IP), 429 with `Retry-After`. In-memory fixed-window counters; reset on restart; not distributed.
- [x] **P1-12** Tests: register/login/refresh happy paths, wrong password, expired refresh token, lockout, change-password (correct, wrong current, empty no-op, policy failure), reset (success then login with the new password, unknown email 404, confirm mismatch changes nothing, sessions revoked, rate limit 429).

## Phase 2 — Persistence and domain model

- [x] **P2-01** Add `SolarX.Infrastructure/Persistence` with `SolarXDbContext`, provider from `D3`, `dotnet ef` migrations, design-time factory.
- [x] **P2-02** Schema v1: `workspaces`, `workspace_members`, `plants`, `inverters`, `panels`, `readings`, `datasets`, `dataset_checks`, `audits`, `audit_inverters`, `audit_daily_trends`, `predictions`, `loss_assessments`, `user_settings`, `workspace_settings`. No notifications table (cancelled).
- [x] **P2-03** Seed a demo workspace on first login/sign-up from `data/processed/test.csv` (idempotent, flagged `isDemo = true`).
- [x] **P2-04** Repository ports in `SolarX.Application/Abstractions` (one interface per aggregate, no `IQueryable` leaking out).
- [x] **P2-05** Persist audit results from `GET /audits/demo` and `POST /audits` (workspace-scoped), keep the response shape byte-identical.
- [x] **P2-06** Persist predictions and loss assessments (append-only history) with the algorithm used.
- [x] **P2-07** Add `created_by_user_id` / `created_at` to every row that records an action; expose nothing extra on the wire.
- [x] **P2-08** `GET /api/v2/workspaces/current`, `GET /api/v2/plants`, `GET /api/v2/plants/{id}/inverters`.
- [x] **P2-09** Indexes: `readings(plant_id, source_key, timestamp)`, `audits(workspace_id, created_at)`, `datasets(workspace_id, created_at)`; document the retention policy (readings/predictions 24 months, dataset blobs 30 days after delete).
- [x] **P2-10** Tests against PostgreSQL 16 (Testcontainers locally, CI `postgres:16` service container): migration applies, seed is idempotent, repositories round-trip.

## Phase 3 — Dataset upload and validation pipeline

- [x] **P3-01** `datasets` row + blob storage (local `data/uploads/{workspace}/{datasetId}.csv` behind `IFileStore`; S3-compatible later) with checksum.
- [x] **P3-02** `POST /api/v2/datasets` — multipart, **20 MB** limit, `.csv` only (415 otherwise), 413 for oversize, returns `202 {datasetId, status: "queued"}`.
- [x] **P3-03** Background worker (`BackgroundService` + in-process channel queue; DB row is the source of truth) that moves a dataset through `queued → validating → validated|invalid → processing → processed|failed`.
- [x] **P3-04** Validation check engine: required columns, dtypes, numeric ranges (mirror `WeatherFeaturesValidator`), missing-value ratio, duplicate timestamps, timezone assumption, unit sanity, min row count, time gaps, unparseable dates. Each check emits `{code, severity, message, fixHint, affectedRows, sampleRows}`.
- [x] **P3-05** Surface CSV defaults as a check (`defaulted` severity) so a file that silently defaults humidity/cloud/wind cannot pass unnoticed.
- [x] **P3-06** `GET /api/v2/datasets/{id}` — status, progress, checks[], counts, error summary.
- [x] **P3-07** `GET /api/v2/datasets/{id}/preview?rows=20` — parsed preview for the "Review data checks" step.
- [x] **P3-08** `POST /api/v2/datasets/{id}/process` — persist readings, run the fleet audit, store predictions; refuse unless `validated`.
- [x] **P3-09** `GET /api/v2/datasets` (paged) and `DELETE /api/v2/datasets/{id}` (soft delete + blob removal).
- [x] **P3-10** `POST /api/v2/datasets/{id}/reprocess` for changed algorithm.
- [x] **P3-11** `POST /api/v2/audits` removed (superseded by `POST /api/v2/datasets` + `POST /api/v2/datasets/{id}/process`); `GET /api/v2/audits/demo` kept.
- [x] **P3-12** Tests: valid file, missing required column, bad date, oversize, wrong extension, duplicate timestamps, worker state machine, idempotent reprocess.

## Phase 4 — Dashboard analytics (P4-01 … P4-08, P4-10)

Chart audit vs. the Python v1 charts on `origin/main`: the 10 old charts (box plots of AC_POWER/LOSS by plant & hour, weather box plot, correlation heatmap, irradiation/module-temperature/temperature scatter pairs, residual histogram, daily-trend series, fleet KPI aggregates) map onto the six analytics endpoints — distribution (P4-05), quartiles (P4-06), correlation (P4-07), scatter (P4-08), soiling-trend (P4-04), kpis (P4-03). All six are required so the Angular frontend can render every chart the old version had.

- [x] **P4-01** Define and document the **soiling ratio** formula (per D1-a): `soilingRatio = clamp01(1 - PR)` over weather-corrected expected output, per panel per day, with a minimum-readings guard; write the formula, its assumptions and its failure modes into the code and into `docs/api/frontend-endpoints.md`.
- [x] **P4-02** Materialise `daily_panel_soiling(workspace_id, panel_id, date, pr, soiling_ratio, readings, confidence)` in the processing worker; backfill job for existing datasets.
- [x] **P4-03** `GET /api/v2/analytics/kpis` — `totalPanels`, `averageSoilingRatio`, `panelsRequiringCleaning`, `fleetPerformanceRatio`, `energyLostKwh`, `lastUpdated`, each with a `delta` vs. the previous period.
- [x] **P4-04** `GET /api/v2/analytics/soiling-trend?from&to&granularity=day|week&panelId=` — series for the soiling chart; returns every range bucket with null statistics for buckets lacking confident observations.
- [x] **P4-05** `GET /api/v2/analytics/distribution?feature=&bins=` — histogram for irradiation / module temperature / hour of day.
- [x] **P4-06** `GET /api/v2/analytics/quartiles?features=` — box-plot stats (min, non-outlier whiskerMin, q1, median, q3, whiskerMax, max, outliers[]); irradiation and relative humidity are supported.
- [x] **P4-07** `GET /api/v2/analytics/correlation?features=` — Pearson matrix for the heatmap; stable online covariance avoids overflow/NaN for large feature offsets.
- [x] **P4-08** `GET /api/v2/analytics/scatter?x=&y=&maxPoints=1000` — down-sampled points (deterministic sampling, documented); supports relative humidity on either axis.
- [x] **P4-09** CUT — analytics caching deferred (TODO: revisit caching + composite indexes if query latency exceeds the p95 < 400 ms target). The indexes it mentioned can be added later if queries turn out slow.
- [x] **P4-10** Tests: empty workspace, single panel, known fixture producing a hand-computed soiling ratio, correlation matrix symmetry.

## Phase 5 — Cleaning recommendations — OUT OF SCOPE

> **Out of scope for the course submission.** The demo delivers phases 1–4 only. The tasks below are kept for reference and must not be implemented.

- [x] **P5-01** `CleaningPolicy` in `SolarX.Domain`: priority score from soiling ratio, loss %, trend slope (getting worse faster = higher), days since last clean, and recoverable energy; thresholds documented and unit-tested.
- [x] **P5-02** `GET /api/v2/recommendations/cleaning` — ranked panels with `{panelId, inverterKey, soilingRatio, lossPercent, trend, priority, reason, recoverableKwh, estimatedSaving, lastCleanedAt}`.
- [x] **P5-03** `POST /api/v2/recommendations/cleaning/{panelId}/acknowledge` — mark cleaned at a date, reset the counter, keep history.
- [x] **P5-04** `GET /api/v2/recommendations/cleaning/history?panelId=` — cleaning log.
- [ ] **P5-08** Tests: ranking order on a fixture, acknowledge resets the score, toggles suppress notifications, threshold boundary (equal vs. below).

## Phase 6 — Models and settings — OUT OF SCOPE

> **Out of scope for the course submission.** The demo delivers phases 1–4 only. The tasks below are kept for reference and must not be implemented.

- [x] **P6-01** `workspace_settings.activeModelId` + `GET /api/v2/workspaces/current/model`, `PUT /api/v2/workspaces/current/model` (validated against `ModelCatalog`).
- [ ] **P6-02** `GET /api/v2/models` gains `activeForWorkspace` (additive, v2-safe) so the Model evaluation screen can show "configured" vs. "awaiting".
- [x] **P6-03** `GET /api/v2/workspaces/current/evaluation` — metrics for the workspace's own processed dataset (MAE/RMSE/R² computed over stored predictions vs. actual), plus the static benchmark table for reference.
- [x] **P6-04** `GET /api/v2/settings/profile` + `PUT /api/v2/settings/profile` (display name, email with uniqueness check and **no** verification step, timezone, locale).
- [ ] **P6-06** `GET /api/v2/workspaces/current` returns `{ id, name, isDemo, plan, panelCount, createdAt }` for the Settings workspace card.
- [ ] **P6-07** Tests: setting a bad model id, duplicate email → 409, settings persist per user vs. per workspace.

## Phase 7 — Deployment and Angular contract — reduced scope

> **Reduced for the course submission.** Only deployment and the Angular API-contract documentation are kept. Hardening tasks and the sign-offs for the dropped phases are out of scope.

- [ ] **P7-01** Angular integration contract: CORS for `http://localhost:4200`, bearer-token auth over `/api/v2`, documented access/refresh token flow. No React work; the React app is reference only.
- [ ] **P7-02** Document the Angular Login / Sign up / Forgot password states against the API error codes. No UI is built in this repo.
- [ ] **P7-03** Sign off the upload contract for Angular: status polling (2 s while active, stop on terminal), checks table, preview and process.
- [ ] **P7-04** Sign off the analytics contract for the Angular chart screens: KPIs, soiling trend, histograms, box plots, heatmap, scatter.
- [ ] **P7-05** Sign off the cleaning recommendation contract for Angular: ranked list, acknowledge, history. — OUT OF SCOPE (phase 5 dropped)
- [ ] **P7-06** Sign off the model evaluation and Settings contract for Angular. — OUT OF SCOPE (phase 6 dropped)
- [ ] **P7-07** Flip `[Authorize]` on the existing v2 endpoints, add CORS for `http://localhost:4200`, and keep a test-only auth bypass for golden execution. The React reference app is not updated and is not expected to work authenticated. — OUT OF SCOPE (not needed for the demo; existing endpoints stay anonymous)
- [ ] **P7-08** Keep the state-mapping table in `docs/api/frontend-endpoints.md` §5 in sync so every designed state is reachable from a real response in the Angular client.
- [ ] **P7-09** API-level contract/e2e tests against the running stack (Playwright API or Newman): bad CSV, wrong password, oversized upload. No React UI e2e. — OUT OF SCOPE (hardening)
- [ ] **P7-10** Deployment: Dockerfile(s) + compose (api, python, postgres), migrations on start behind a flag, `/health/ready` gating, secrets from env.
- [ ] **P7-11** Observability: structured logs with a request id, latency metrics per endpoint, an error-rate panel. — OUT OF SCOPE (hardening)
- [ ] **P7-12** Publish the API docs (Apidog + a hosted OpenAPI link) and hand `docs/api/frontend-endpoints.md` to the Angular developer.

---

## Phase F — Angular frontend (in `frontend-ng/`, plan in `plans/`)

> Added 11 Dec 2026 when D6 was revised (see `00-gap-analysis.md` §0). Detailed tasks: `plans/10-phase-1-foundations.md` … `plans/20-phase-11-hardening.md`; index: `plans/21-task-index.md`. Tasks below mirror the phase exit criteria — tick a phase here when its plan file is fully ticked.

- [ ] **F1** Foundations: design tokens, API client + ProblemDetails parser, auth store, routing skeleton, lint (see `plans/10-phase-1-foundations.md`; includes F1-01, this docs revision itself).
- [ ] **F2** Auth: login / sign up / forgot password with all designed states wired to real error codes; token refresh interceptor; guards (`plans/11-phase-2-auth.md`).
- [ ] **F3** App shell: header with workspace chip, sidebar nav, logout, responsive drawer (`plans/12-phase-3-app-shell.md`).
- [ ] **F4** Dashboard: KPI cards with deltas, soiling trend, distribution, quartiles, correlation, scatter — custom SVG charts, live analytics endpoints (`plans/13-phase-4-dashboard.md`).
- [ ] **F5** Upload dataset: 3-step wizard (upload → validate → process) with the 10-state machine, checks table, preview, process polling, audit view (`plans/14-phase-5-upload.md`).
- [ ] **F6** Model evaluation: workspace metrics, benchmark table with active/winner flags, active-model selector, feature importances (`plans/15-phase-6-models.md`).
- [ ] **F7** Settings: profile card, change-password card, workspace card; notification preferences omitted (D8), preview links omitted (D7) (`plans/16-phase-7-settings.md`).
- [ ] **F8** Cleaning recommendations: ranked list, band filters, acknowledge dialog, history — built from the API contract (no Figma design exists) (`plans/17-phase-8-cleaning.md`).
- [ ] **F9** Engine screens: predictions simulator, single loss assessment, forecast (hourly curve, daily cards, fallback banner) (`plans/18-phase-9-engine.md`).
- [x] **F10** Responsive & accessibility pass: implementation and automated verification accepted with documented user waivers for remaining manual responsive, axe, keyboard-walkthrough, touch-target, and screen-reader checks; see `plans/19-phase-10-responsive-a11y.md` (waived checks are not claimed as passed).
- [x] **F11** Hardening: route titles, 404, global errors, session expiry, ≥80% core/shared test coverage, production build, and docs handover complete. F10 manual-check waivers remain explicit and unchanged; see `plans/20-phase-11-hardening.md`.

## Cancelled by the user's decisions (10 Dec 2026) — do not rebuild

| ID | Was | Why |
|---|---|---|
| P5-05 | Threshold evaluation job creating notifications | Notification preferences cancelled |
| P5-06 | `GET /notifications`, mark read / read-all | Same |
| P5-07 | Email delivery of alerts | Same, plus no mail |
| P6-05 | `GET/PUT /settings/notifications` | Same |
| P1-07 | `POST /auth/password-reset-request` + admin approval | The user overrode the safeguard: reset is one unauthenticated call (see P1-08) |

Also cancelled, not a task ID: OTP/2FA and email verification (`D2b`), the mail integration (`D4`), and the two prototype preview links *Preview save error and recovery* / *Preview input validation example* (`D7`). Save-error handling itself stays. Password reset is a single anonymous endpoint (P1-08) by the user's explicit decision; the approval step (P1-07) was dropped at his request. It is demo-only and flagged for revisit before real users.

## Later / not scheduled

- Multi-plant switching and per-plant dashboards.
- Role-based access (owner / analyst / viewer) — schema already carries `workspace_members.role`.
- Export (CSV/PDF) of audits and cleaning plans.
- Live weather ingestion into the dashboard (Open-Meteo forecast is available today; on-site sensor ingestion is not).
- Mobile app / push notifications.


