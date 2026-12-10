# Phase 7 — Frontend wiring, hardening, delivery

**Goal:** the React app becomes the product in the Figma file, the old endpoints get auth, and the thing is deployable and documented.
**Prereqs:** phases 1-6. **Blocks:** nothing.

## Stack (D6)

Keep React 18 + Vite, inline styles and the existing `ThemeContext`/`colors`. Add:
- `react-router-dom` for the 7 routed screens (the current app is tab state in `App.jsx`).
- `recharts` for the dashboard charts.
- A small `AuthContext` (access token in memory, refresh token per D6 decision, `401` → refresh → retry once).
- `react-hook-form` only if the auth/settings forms get unwieldy; the existing pages use plain state and that is fine.

Do not introduce Tailwind, MUI, or a state library in this phase.

## Work

1. **Routing + auth shell** (P7-01, P7-02): `/login`, `/signup`, `/forgot-password` (one step: email plus the new password twice, then back to Login), then a protected shell with `/dashboard`, `/upload`, `/predictions`, `/model-evaluation`, `/cleaning`, `/settings`. There is no `/reset-password` token route: nothing arrives by mail.
2. **Upload wizard** (P7-03): the four steps from the design. Poll `GET /datasets/{id}` every 2 s while `status` is non-terminal; stop on `validated|invalid|processed|failed`; render the checks table grouped by severity with the `fixHint` inline.
3. **Dashboard** (P7-04): KPI cards → `/analytics/kpis`; soiling line → `/analytics/soiling-trend`; histograms → `/analytics/distribution`; box plots → `/analytics/quartiles`; heatmap → `/analytics/correlation`; scatter → `/analytics/scatter`. One fetch per panel, in parallel, each with its own skeleton and error state.
4. **Cleaning** (P7-05) and **Model evaluation + Settings** (P7-06).
5. **Flip auth** (P7-07): put `[Authorize]` on the existing v2 endpoints, update `frontend/src/services/solarApi.js` to attach the bearer token and handle refresh. Run the golden fixtures with an auth bypass for tests (a test-only policy).
6. **State mapping** (P7-08): implement the table in `docs/api/frontend-endpoints.md` §5 so every designed state (invalid email, required fields, incorrect credentials, too large, unsupported format, upload failed, saving, save error, no configured model) is reachable from a real response. A state that can only be reached by hardcoding is a bug.
7. **e2e** (P7-09): Playwright, one happy path and three failures (bad CSV, wrong password, oversized upload).
8. **Deploy** (P7-10): `Dockerfile` for the API (multi-stage, `dotnet publish`), the existing `ai-service` Dockerfile if present, `docker-compose.yml` with `api`, `ai-service`, `postgres`. Migrations run on start only when `Database:MigrateOnStart=true`. `/health/ready` gates the api container.
9. **Observability** (P7-11): request-id middleware (already have `ExceptionHandlingMiddleware`; add correlation), Serilog or the built-in logger to JSON, per-endpoint latency, error-rate.
10. **Docs handover** (P7-12): publish the spec (Apidog + a hosted OpenAPI), send `docs/api/frontend-endpoints.md` to the frontend team, and flip every `x-solarx-status` for the shipped phases.

## Contract safety

- Do not rename or retype any existing v2 field while wiring the frontend. If the frontend needs a different shape, adapt in `solarApi.js`.
- Deleting a field the current pages use is a breaking change: keep it, mark `deprecated: true` in the spec, remove in v3.

## Acceptance

- A new user can sign up, land on a seeded demo workspace, upload a broken CSV, see why it broke, fix it, process it, see a dashboard with real numbers, open the cleaning list and acknowledge a panel — all in a browser, no console errors.
- Every endpoint the app calls is in `openapi.yaml` marked `implemented`.
- `docker compose up` on a clean machine serves the app on one port with a working database.
- Playwright suite green in CI.

## Out of scope

Mobile-native apps, i18n/Arabic RTL (worth a follow-up if the users are Arabic-speaking), dark-mode polish beyond the existing theme, performance work beyond p95 targets already set in phase 4.
