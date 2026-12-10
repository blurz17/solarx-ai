# Phase 6 — Models and settings

**Goal:** make the Model evaluation and Settings screens real: a configured model per workspace, evaluation metrics on the workspace's own data, and profile settings that persist.
**Prereqs:** phase 2 (settings tables, users). **Can run parallel with phases 4-5.**

## Scope change from the 10 Dec decisions

- **Notification preferences section cancelled** (assumed reading — `00-gap-analysis.md` §0.1). `GET/PUT /settings/notifications` is gone, as are `predictionThresholdKw`, `notifyDatasetIssues` and `notifyCleaningRecommendations`. Task P6-05 is cancelled.
- **No mail, no OTP:** profile updates no longer carry an email-verification step. Email is a plain field with a uniqueness check; accept that this means no proof of ownership (recorded as an accepted tradeoff).
- **Python notebooks frozen** (user, 10 Dec): the model catalogue, benchmarks and feature importances are constants from the existing models. This phase reads them; it never retrains anything.

## What already exists (do not rebuild)

`GET /api/v2/models` already returns `defaultAlgorithm`, `loadedAlgorithms`, the algorithm catalogue with `isDefault`/`isLoaded`, the full benchmark table (train/val/test MAE, RMSE, R² per algorithm, winner flag) and feature importances. The Model evaluation screen's static content maps directly onto it. The gap is **per-workspace configuration** and **metrics computed on the workspace's own dataset** — both computed in C# from stored predictions, no Python change.

## Endpoints

```http
GET /api/v2/workspaces/current/model
200 { "activeModelId": "gradient-boosting", "configured": true, "updatedAt": "..." }
    configured=false is the "Awaiting configured model" state in the design.

PUT /api/v2/workspaces/current/model
{ "modelId": "xgboost" }   → 200 | 400 unknown_model (detail lists valid ids)

GET /api/v2/workspaces/current/evaluation?from=&to=
200 {
  "activeModelId": "gradient-boosting",
  "dataset": { "datasetId": "...", "rows": 11870, "from": "...", "to": "..." },
  "metrics": { "mae": 86.5, "rmse": 141.2, "r2": 0.739, "mape": 0.114, "samples": 11870 },
  "benchmarks": [ { "algorithm": "gradient-boosting", "name": "Gradient Boosting", "isWinner": true,
                    "testMae": 86.5, "testR2": 0.739, "isActive": true } ],
  "featureImportances": [ { "feature": "IRRADIATION", "label": "Irradiation", "importance": 0.52 } ]
}
```
`metrics` are computed over stored predictions vs. stored actual readings for that workspace. If the workspace has no processed dataset, return `200` with `dataset: null` and `metrics: null` — not an error. The screen shows its empty state.

```http
GET /api/v2/settings/profile
200 { "displayName": "Alex", "email": "alex@solarclean.demo",
      "timezone": "Africa/Cairo", "locale": "en" }

PUT /api/v2/settings/profile
{ "displayName": "Alex", "email": "alex@solarclean.demo", "timezone": "Africa/Cairo", "locale": "en" }
200  (409 email_taken if the new email belongs to another account; no verification step)
```

Password change is `POST /api/v2/auth/change-password` from phase 1 — the Settings screen reuses it, including the "leave empty to keep current password" behaviour. Do not add a second password endpoint.

Cancelled by decision: `GET /api/v2/settings/notifications`, `PUT /api/v2/settings/notifications`.

## Screen mapping (Settings)

| Design section | Source |
|---|---|
| Profile information | `GET/PUT /settings/profile` |
| Change password | `POST /auth/change-password` (empty fields = no change) |
| ~~Notification preferences~~ | **Cancelled** — section removed from scope |
| Workspace card (`DEMO SOLAR FARM`) | `GET /workspaces/current` from phase 2 |
| Save changes / saving / save error | `PUT` → 200 / in-flight / 400 + 500 ProblemDetails |

## Tasks

P6-01 … P6-04, P6-06, P6-07 in `TODO.md`. **P6-05 is cancelled** (notification settings endpoint).

## Acceptance

- Selecting a model changes the algorithm used by `POST /predictions`, `POST /loss-assessments`, `GET /audits/*` and `GET /forecasts` for that workspace when the client omits `algorithm` (verify with a test).
- `GET /workspaces/current/evaluation` returns the empty state on a fresh workspace.
- Profile settings survive logout/login; a duplicate email returns `409 email_taken`.
- No settings endpoint mentions notifications, thresholds or toggles.

## Out of scope

Custom model upload, per-plant model overrides, training from the UI, user management/invites, notification settings, email verification.
