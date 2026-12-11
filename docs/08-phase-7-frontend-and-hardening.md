# Phase 7 — Angular API contract support, hardening, delivery

**Goal:** make `/api/v2` ready for the Angular client (built by a separate developer), flip auth safely, and ship a deployable, observable stack with documentation the Angular developer can build against.
**Prereqs:** phases 1-6. **Blocks:** nothing.

## Frontend decision (D6)

The product frontend is **Angular**, built outside this repo by a separate developer. The React app in `frontend/` is the **reference implementation** of screens and flows: it stays for comparison and demo purposes, **no React work is planned**, and it is not expected to keep working after P7-07 flips auth.

The API must support an Angular client:

- CORS allows `http://localhost:4200` (the Angular dev server). Keep `http://localhost:5173` only for the reference app in local dev.
- Auth is bearer-token over `/api/v2`: `Authorization: Bearer <accessToken>`, a 15-minute access token plus a rotating 30-day refresh token (phase 1).
- `docs/api/openapi.yaml` is the codegen contract; `docs/api/frontend-endpoints.md` is the screen-by-screen guide.

## Work

1. **CORS and auth contract** (P7-01, P7-02): add the Angular origin to `Cors:AllowedOrigins`; document the login/signup/reset state mapping and the token refresh flow (`401` → refresh → retry once) for the Angular developer. No UI is built in this repo.
2. **Upload contract** (P7-03): verify the four-step flow — upload, poll `GET /datasets/{id}` every 2 s while `status` is non-terminal, stop on `validated|invalid|processed|failed`, render checks grouped by severity with the `fixHint`, preview with `GET /datasets/{id}/preview`.
3. **Analytics contract** (P7-04): verify each chart endpoint against the design and `frontend-endpoints.md`: KPIs, soiling trend, histograms, box plots, correlation heatmap, scatter.
4. **Cleaning and model/settings contracts** (P7-05, P7-06).
5. **Flip auth** (P7-07): put `[Authorize]` on the existing v2 endpoints, add CORS for `http://localhost:4200`, and keep a test-only auth bypass so the golden execution suite can run. The React reference app is not updated.
6. **State mapping** (P7-08): keep the table in `docs/api/frontend-endpoints.md` §5 in sync so every designed state (invalid email, required fields, incorrect credentials, too large, unsupported format, upload failed, saving, save error, no configured model) is reachable from a real response in the Angular client.
7. **Contract/e2e** (P7-09): API-level tests against a running stack (Playwright API or Newman): bad CSV, wrong password, oversized upload. No React UI e2e.
8. **Deploy** (P7-10): `Dockerfile` for the API (multi-stage, `dotnet publish`), the existing `ai-service` Dockerfile if present, and `docker-compose.yml` with `api`, `ai-service` and `postgres`. Migrations run on start only when `Database:MigrateOnStart=true`. `/health/ready` gates the api container.
9. **Observability** (P7-11): request-id middleware (already have `ExceptionHandlingMiddleware`; add correlation), JSON logs, per-endpoint latency, error-rate.
10. **Docs handover** (P7-12): publish the spec (Apidog + a hosted OpenAPI), send `docs/api/frontend-endpoints.md` to the Angular developer, and flip every `x-solarx-status` for the shipped phases.

## Contract safety

- Do not rename, remove, retype or change the units of an existing v2 field. If the Angular client needs a different shape, adapt in the client or add `/api/v3`; never break v2.
- Deleting a field a shipped client uses is a breaking change: keep it, mark `deprecated: true` in the spec, remove in v3.
- Phase 7 adds no React code and no Angular code in this repository.

## Acceptance

- An Angular developer can sign up, get tokens, call every implemented endpoint with a bearer token, and build the designed screens from `frontend-endpoints.md` without asking for a shape change.
- CORS preflight from `http://localhost:4200` succeeds; `Authorization` and `Content-Type` are allowed headers.
- After P7-07, every `/api/v2` endpoint except `/health*` returns `401` without a token.
- Every endpoint the Angular client calls is marked `implemented` in `openapi.yaml`.
- The golden execution suite passes with the test-only auth bypass.
- `docker compose up` on a clean machine serves the API, AI service and PostgreSQL; `/health/ready` is green.
- The API contract/e2e suite is green in CI.

## Out of scope

Angular UI implementation (separate developer/repo), React changes, mobile-native apps, i18n/Arabic RTL, dark-mode polish beyond the existing theme tokens, and performance work beyond the p95 targets in phase 4.
