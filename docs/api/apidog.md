# Apidog setup and handover

The API contract lives in `docs/api/openapi.yaml` (OpenAPI 3.1). Apidog imports it and becomes the shared reference for the Angular developer.

## 1. Import

1. Apidog → **Settings → Import Data → OpenAPI / Swagger**.
2. Choose **File**, pick `docs/api/openapi.yaml`, import mode **Merge** (so re-imports update rather than duplicate).
3. Apidog creates folders from the `tags` in the spec: Predictions, Loss, Audits, Forecasts, Models, Health, Auth, Workspaces, Datasets, Analytics, Recommendations, Settings. (There is no Notifications folder: that scope was cancelled.)

## 2. Environments

Create two environments in Apidog:

| Environment | Base URL | Notes |
|---|---|---|
| `Local` | `http://localhost:8000` | the API on your machine |
| `Dev` | the deployed API URL | filled in when phase 7 deploys |

If auth is on (phase 1+), add an environment variable `accessToken` and set the project-level auth to **Bearer Token → `{{accessToken}}`**.

## 3. What to expect from the import

- **10 operations are live** (`x-solarx-status: implemented`): predictions, loss assessments, audits demo, audits upload, forecasts, models, health ×4. These return real data from the running API.
- **31 operations are planned** (`x-solarx-status: planned`, with `x-solarx-phase`): auth, workspaces, datasets, analytics, recommendations, settings, model configuration. Apidog's mock will answer them from the schemas; the real ones start working as each phase ships.
- Apidog keeps the `x-solarx-*` extensions on the operation, so you can filter or sort by status in the UI.

**Removed on 10 Dec 2026 by the user's decisions:** email verification/OTP/2FA, notification preferences and notification delivery. They are gone from the spec, so a re-import will delete them from Apidog — that is expected, not an import error. Password reset was **simplified**: one anonymous `POST /auth/password-reset` (email + new password twice), no token and no approval — the user's explicit decision, demo-only and marked as debt in the spec description.

## 4. Keep it in sync

- The YAML in the repo is the **source of truth**, not the Apidog UI. Edit the YAML, open a PR, re-import. Do not hand-edit schemas in Apidog; they get overwritten.
- A phase is done when its paths flip from `planned` to `implemented` in the YAML (task P7-12 flips the last ones).
- Every operation has a unique, stable `operationId`; Apidog uses it as the operation key. CI (P0-02) fails on a missing or duplicate id.
- CI (P0-02) lints the YAML and (P0-05) checks that every controller route appears in it.

## 5. Mock-first frontend work

While a screen's endpoints are still `planned`, the frontend can build against Apidog's mock:

1. Enable **Mock** on the project, note the mock base URL.
2. Point the Angular client's API base URL at the mock base. (The reference React app uses `VITE_API_URL`; it receives no new work.)
3. When the phase ships, switch the base URL back to the real API. No client code changes, because the shapes are the same.

## 6. Tests worth adding in Apidog (after the API is up)

Apidog can run a small contract suite; add these five and wire them into the same CI job that runs `dotnet test`:

1. `GET /health` → 200, `modelsLoaded == true`.
2. `POST /api/v2/predictions` with the example body → 200, `perInverterKw > 0`, `models.length >= 1`.
3. `POST /api/v2/predictions` with `irradiation: 9` → 400 with `errors["weather.irradiation"]`.
4. `POST /api/v2/loss-assessments` with `actualAcPowerKw: 720` → 200, `lossPercent` between -100 and 100.
5. `GET /api/v2/forecasts?days=9` → 400 (`days` max is 7).

## 7. Handover note

Give the Angular developer: the Apidog project invite, `docs/api/frontend-endpoints.md`, and the mock base URL. Tell them explicitly which operations are `implemented` today (the list in §3) so nobody builds against a mock and thinks it is the API.
