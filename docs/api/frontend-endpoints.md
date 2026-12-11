# Frontend endpoint guide

For the Angular developer (D6). Everything here is derived from the code in this repo, not from a design mock. The React app in `frontend/` is the reference implementation of screens and flows; it receives no new work.
Machine-readable version: `openapi.yaml` (import it into Apidog, see `apidog.md`).
Each operation in the spec carries `x-solarx-status`:
- `implemented` — live today, call it now.
- `planned` — contracted, not built yet (`x-solarx-phase` says which build phase delivers it). Code against it; the mock server answers it.

---

## 1. Conventions

| Item | Value |
|---|---|
| Base URL (dev) | `http://localhost:8000`; call `/api/v2/...` with CORS. The reference React app is the only client that uses a Vite proxy (`/api` → 8000) |
| Path prefix | `/api/v2` (health also answers at `/health`) |
| Content type | `application/json` unless noted; uploads are `multipart/form-data` |
| Casing | **camelCase**, both ways |
| Errors | RFC 7807 `ProblemDetails`; validation failures add `errors: { field: [messages] }` |
| Auth | `Authorization: Bearer <accessToken>` on every `/api/v2/datasets/*`, `/api/v2/workspaces/*`, `/api/v2/settings/*` call. Access tokens last 15 minutes; refresh tokens rotate on every use. See §6 Token flow. |
| Email | **none.** The system sends no email (decision 10 Dec 2026): no verification codes, no reset links, no alerts. Password change is a database check. |
| Timezone | the API returns ISO-8601 with offset; calendar days are `yyyy-MM-dd` |
| CORS | `http://localhost:4200` (Angular dev server) is allowed. The policy is `AllowAnyOrigin()` for the demo — tighten before real users. No code change is needed for Angular. |

Error body:

```json
{
  "type": "https://tools.ietf.org/html/rfc7231#section-6.5.1",
  "title": "validation_failed",
  "status": 400,
  "detail": null,
  "errors": { "weather.irradiation": ["Must be between 0 and 1.5 kW/m²."] }
}
```

`title` is the machine-readable code. Switch on it, never on `detail`.

---

## 2. Live endpoints (call these now)

### 2.1 `POST /api/v2/predictions` — power simulator

```json
{
  "weather": {
    "irradiation": 0.82,
    "ambientTemperature": 31.5,
    "moduleTemperature": 45.2,
    "relativeHumidity": 42,
    "cloudCover": 12,
    "windSpeed": 3.4,
    "hour": 12
  },
  "algorithm": "gradient-boosting",
  "inverterCount": 44
}
```

```json
{
  "algorithm": "gradient-boosting",
  "perInverterKw": 18.42,
  "stationTotalKw": 810.48,
  "inverterCount": 44,
  "models": [
    { "algorithm": "gradient-boosting", "name": "Gradient Boosting", "perInverterKw": 18.42 },
    { "algorithm": "xgboost", "name": "XGBoost", "perInverterKw": 18.11 }
  ],
  "derived": { "moduleTemperature": 45.2, "tempDiff": 13.7, "hourSin": 0.0, "hourCos": -1.0 }
}
```

Watch out:
- `inverterCount` is **required** (1-500). Omitted → 0 → `400`.
- `weather` is **required**. Omitted → `400` with `errors.weather`.
- An omitted numeric weather field becomes `0` and is *not* rejected. Always send all seven fields, or the model scores a fake clear-sky-midnight reading.
- `algorithm` is optional; omit it to use the workspace default.

### 2.2 `POST /api/v2/loss-assessments` — actual vs expected

```json
{ "actualAcPowerKw": 720, "weather": { "...": "same shape as above" }, "algorithm": "gradient-boosting" }
```

```json
{
  "algorithm": "gradient-boosting",
  "actualKw": 720,
  "expectedKw": 812.62,
  "lossKw": 92.62,
  "lossPercent": 11.4,
  "performanceRatio": 0.886,
  "status": "WARNING",
  "statusLabel": "Warning (soiling / thermal)",
  "diagnosis": "Moderate underperformance (11.4% gap) not explained by weather — typical of dust/soiling or partial shading.",
  "recommendation": "Schedule panel washing/cleaning and inspect nearby shading obstacles."
}
```

`status` is an **uppercase** code straight from `LossStatus.ToCode()`: `HEALTHY`, `WARNING`, `CRITICAL`, `CRITICAL_OUTAGE`, `CRITICAL_UNDERPERFORMANCE`, `STANDBY`. `statusLabel` is what you show. Switch on the code, never on the label text.

### 2.3 `GET /api/v2/audits/demo?algorithm=&plantId=` — fleet audit, bundled data

```json
{
  "algorithm": "gradient-boosting",
  "availablePlants": ["4135001", "4136001"],
  "summary": {
    "activeReadings": 9922, "inverterCount": 44,
    "averageActualKw": 520.7, "averageExpectedKw": 510.05, "averageLossKw": -10.65,
    "fleetPerformanceRatio": 1.018, "daytimeOutageReadings": 496,
    "healthyInverters": 26, "warningInverters": 4, "criticalInverters": 14
  },
  "inverters": [
    {
      "plantId": "4136001", "sourceKey": "Qf4GUc1pJu5T6c6", "readings": 227,
      "actualKw": 303.62, "expectedKw": 445.04, "lossKw": 141.43, "performanceRatio": 0.78,
      "outageCount": 55, "status": "CRITICAL", "statusLabel": "Critical",
      "recommendation": "Inspect inverter fault logs, string fuses & heavy soiling"
    }
  ],
  "dailyTrend": [
    { "date": "2020-05-15", "actualKw": 512.4, "expectedKw": 548.1, "lossKw": 35.7, "performanceRatio": 0.935 }
  ]
}
```

`plantId` is a **string** on the wire even when the CSV holds a number. Pass it back as-is.

Inverter `status` is uppercase here too: `HEALTHY`, `WARNING`, `CRITICAL` (`InverterStatus.ToCode()`).

### 2.4 `GET /api/v2/datasets/{datasetId}/audit?algorithm=&plantId=` — dataset audit

Same `AuditResponse` shape as `GET /audits/demo` (§2.3): `{ algorithm, availablePlants[], summary, inverters[], dailyTrend[] }`.

Query params:
- `algorithm` — one of `gradient-boosting`, `xgboost`, `random-forest`, `linear-regression`.
- `plantId` — optional string filter.

Status codes:
- `200` — audit for the processed dataset.
- `404` — unknown dataset id, or not in your workspace.
- `409` — `title: dataset_not_processed` — the dataset has not been processed yet; no audit exists.
- `401` — missing or invalid bearer token.

This endpoint requires `Authorization: Bearer <accessToken>`.

### 2.5 `GET /api/v2/forecasts?latitude=&longitude=&days=&inverterCount=&algorithm=`

Defaults: `latitude 12.97`, `longitude 77.59`, `days 3` (1-7), `inverterCount 1` (1-500).

```json
{
  "source": "open-meteo",
  "timezone": "Asia/Kolkata",
  "location": { "latitude": 12.97, "longitude": 77.59 },
  "inverterCount": 44,
  "algorithm": "gradient-boosting",
  "daily": [
    { "date": "2026-12-10", "peakStationKw": 742.1, "totalEnergyKwh": 3980.4, "peakHour": "12:00", "averageCloudCover": 18, "maxTemperatureC": 31.2 }
  ],
  "hourly": [
    { "time": "2026-12-10T06:00:00+05:30", "date": "2026-12-10", "hour": 6, "irradiation": 0.12,
      "shortwaveRadiationWm2": 118, "ambientTemperatureC": 24.1, "cloudCover": 20, "humidity": 62,
      "windSpeed": 2.8, "predictedPerInverterKw": 1.94, "predictedStationTotalKw": 85.4 }
  ]
}
```

### 2.6 `GET /api/v2/models`

`defaultAlgorithm`, `target`, `totalModels`, `loadedAlgorithms[]`, `algorithms[]` (`id`, `name`, `pythonName`, `isDefault`, `isLoaded`), `features[]`, `benchmarks[]` (train/val/test MAE, RMSE, R² per algorithm + `isWinner` + `notes`), `featureImportances[]`.
This is the whole Model evaluation screen's static content. Phase 6 adds `activeForWorkspace` and a per-workspace metrics endpoint.

### 2.7 Health

`GET /health` and `GET /api/v2/health` → `{ status, version, modelsLoaded, defaultAlgorithm, algorithmsAvailable[] }`, `503` when the Python service is down.
`GET /health/live` → `{ status, version }`. `GET /health/ready` → same as `/health`.
`GET /api/v2/health/live` and `GET /api/v2/health/ready` mirror those two under the versioned prefix.

### 2.8 Auth

| Call | Method | Auth | Purpose |
|---|---|---|---|
| `/api/v2/auth/register` | POST | none | Create account. `201` with `{ userId, email, displayName, workspaceId, roles[] }`. `409 email_taken` if the email exists. |
| `/api/v2/auth/login` | POST | none | `{ email, password, rememberMe }` → `200 { accessToken, expiresIn, refreshToken, user }`. `401 invalid_credentials`. `429` rate limited. |
| `/api/v2/auth/refresh` | POST | none | `{ refreshToken }` → `200 { accessToken, expiresIn, refreshToken, user }`. Rotates the refresh token. `401 token_expired`. |
| `/api/v2/auth/logout` | POST | optional body | Revoke refresh token(s). `204`. |
| `/api/v2/auth/change-password` | POST | bearer | `{ currentPassword, newPassword, confirmPassword }`. Empty body is a `204` no-op. `400 invalid_current_password`. |
| `/api/v2/auth/password-reset` | POST | none | Anonymous: `{ email, newPassword, confirmPassword }`. `204` on success; all sessions revoked. `404 not_found` for unknown email → show **"Email doesn't exist. Contact admin."** |
| `/api/v2/auth/me` | GET | bearer | `{ userId, email, displayName, workspaceId, roles[] }`. `401` without a usable token. |

Access tokens last **15 minutes**. Refresh tokens rotate on every use (30 days with `rememberMe`, otherwise 1 day).

---

## 3. Screen → endpoint map

| Screen (Figma) | Today | After the build |
|---|---|---|
| 01 Login | — | `POST /auth/login`, `GET /auth/me` |
| 02 Sign up | — | `POST /auth/register` |
| 03 Forgot password | — | `POST /auth/password-reset` — one step: email + new password twice, then back to Login. Unknown email → inline **"Email doesn't exist. Contact admin."** + Back |
| 04 Dashboard | — | `GET /analytics/kpis`, `/analytics/soiling-trend`, `/analytics/distribution`, `/analytics/quartiles`, `/analytics/correlation`, `/analytics/scatter` |
| 05 Upload dataset | `POST /audits` (sync, no checks) | `POST /datasets`, `GET /datasets/{id}` (poll), `GET /datasets/{id}/preview`, `POST /datasets/{id}/process`, `GET /datasets/{id}/audit` |
| Predictions | `POST /predictions`, `POST /loss-assessments`, `GET /forecasts` | same + workspace model default |
| 08 Model evaluation | `GET /models` | `GET /workspaces/current/evaluation`, `GET/PUT /workspaces/current/model` |
| Cleaning recommendation | — | `GET /recommendations/cleaning`, `POST /recommendations/cleaning/{panelId}/acknowledge`, `GET /recommendations/cleaning/history` |
| 09 Settings | — | `GET/PUT /settings/profile`, `POST /auth/change-password`, `GET /workspaces/current` |
| Header workspace chip (`DEMO SOLAR FARM`) | — | `GET /workspaces/current` |
| Notification preferences block / bell | — | **cancelled** — no notification system (see §11) |

Dashboard analytics notes: soiling-trend returns every daily or range-anchored weekly bucket, including
empty buckets; their soiling averages and P90 values are `null` when no confident readings exist. The chart
leaves those buckets blank instead of drawing a zero or connecting across the gap, and spans the selected
date range. Quartile features include `relativeHumidity`; each series includes `whiskerMin`
and `whiskerMax` (the lowest/highest observations within the 1.5×IQR bounds), while `min`/`max` preserve
the absolute observed range and `outliers` lists values beyond those bounds. Correlation accepts all eight
supported features: `irradiation`, `moduleTemperature`, `ambientTemperature`, `relativeHumidity`,
`tempDiff`, `cloudCover`, `windSpeed`, and `acPower`. Scatter axes accept those same eight reading
features, including `relativeHumidity`.

---

## 4. Upload flow (phase 3) — the one that needs polling

```
1. POST /datasets  (multipart: file)          → 202 { datasetId, status: "queued" }
2. poll GET /datasets/{id} every 2 s
     queued → validating → validated | invalid
3. if invalid: render checks[] (severity error → blocking, warning → advisory, defaulted → "we filled this in for you")
4. optional: GET /datasets/{id}/preview?rows=20 for the "Review data checks" step
5. POST /datasets/{id}/process                 → 202 { datasetId, status: "processing" }
6. poll GET /datasets/{id} until processed | failed
7. GET /datasets/{id}/audit                    → 200 AuditResponse (same shape as GET /audits/demo)
```

All dataset calls require `Authorization: Bearer <accessToken>`.

Stop polling on `validated`, `invalid`, `processed`, `failed`. Do not poll faster than 1 s; 2 s is the agreed cadence. Cap at 5 minutes and then show "taking longer than expected" rather than spinning forever.

`progress` is `0..1` and only meaningful during `validating` and `processing`.

---

## 5. Design state → API result

Every state drawn in Figma must be reachable from a real response. This is the mapping; if you find yourself faking a state in the client, the contract is missing something — say so.

| Design state | Call | Fields read | 400 | 401 | 404 | 409 | 503 |
|---|---|---|---|---|---|---|---|
| Required fields | `POST /auth/login` | `errors.email`, `errors.password` | Show field errors inline | — | — | — | — |
| Invalid email | `POST /auth/login` | `title` | Show "invalid email" | — | — | — | — |
| Incorrect credentials | `POST /auth/login` | `title: invalid_credentials` | — | Show "wrong email or password" | — | — | — |
| Change password: empty | `POST /auth/change-password` | — | 204 no-op ("leave fields empty to keep current password") | — | — | — | — |
| Change password: wrong current | `POST /auth/change-password` | `title: invalid_current_password` | Show "current password is wrong" | — | — | — | — |
| Forgot: passwords mismatch | client-side + `POST /auth/password-reset` | `errors.confirmPassword` | Show field error | — | — | — | — |
| Forgot: unknown email | `POST /auth/password-reset` | — | — | — | `title: not_found` → **"Email doesn't exist. Contact admin."** | — | — |
| Forgot: success | `POST /auth/password-reset` | — | — | — | — | — | — → `204`, send to Login |
| Account created | `POST /auth/register` | `userId`, `email` | Show field errors | — | — | `title: email_taken` → "account already exists" | — |
| Uploading | `POST /datasets` | `datasetId`, `status` | Show field errors | — | — | — | — |
| Uploaded | `POST /datasets` | `datasetId` | `413 title: payload_too_large` (20 MB) / `415 title: unsupported_media_type` | — | — | — | — |
| Validating | `GET /datasets/{id}` | `status`, `checks[]`, `progress` | — | — | `not_found` | — | — |
| Validated | `GET /datasets/{id}` | `status === "validated"` | — | — | — | — | — |
| Invalid | `GET /datasets/{id}` | `checks[]` where `severity === "error"` | — | — | — | — | — |
| Upload failed | `GET /datasets/{id}` | `status === "failed"`, `errorMessage` | — | — | — | — | — |
| Too large | `POST /datasets` | — | `title: payload_too_large` (20 MB limit) | — | — | — | — |
| Unsupported format | `POST /datasets` | — | `title: unsupported_media_type` (not a CSV) | — | — | — | — |
| Awaiting configured model | `GET /workspaces/current/model` | `configured` | — | — | — | — | — |
| Saving | `PUT /settings/profile` | — | — | — | — | — | — |
| Save error | `PUT /settings/profile` | `errors` map | Show field errors | — | — | `title: email_taken` | — |
| Dataset audit ready | `GET /datasets/{id}/audit` | `algorithm`, `availablePlants`, `summary`, `inverters`, `dailyTrend` | — | — | `not_found` | `title: dataset_not_processed` | — |
| Session expired | protected API request receives `401`, then `POST /auth/refresh` fails | clear local session; navigate to `/login` with internal `returnUrl` and `sessionExpired=true` | — | refresh failure ends session; login shows **"Your session ended. Please log in again."** and after login returns to the requested internal path (unsafe/external paths fall back to `/dashboard`) | — | — | — |
| Not found | client-side unmatched route (`**`) | no API request; inspect current auth session | — | public route; show a dashboard link when authenticated or login link otherwise | — | — | — |
| Unhandled client exception | Angular global `ErrorHandler` | no API response is fabricated or exposed; present a dismissible inline fallback | — | — | — | — | — |

---

## 6. Token flow end to end

### Where to keep tokens

- Store `accessToken` and `refreshToken` in an Angular service (in memory) **and** in `localStorage` so a page reload keeps the session.
- Restore from `localStorage` on app bootstrap.
- On sign-out, clear both from memory and `localStorage`.

### HttpInterceptor

Attach `Authorization: Bearer <accessToken>` to every outgoing request whose URL matches `/api/v2` (except auth token endpoints themselves, which send no bearer header).

Pseudo-code:

```typescript
intercept(req, next) {
  if (!req.url.includes('/api/v2')) return next.handle(req);
  const token = this.authService.accessToken;
  const authReq = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  return next.handle(authReq).pipe(
    catchError(err => {
      if (err.status === 401) {
        return this.handle401(authReq, next);
      }
      return throwError(() => err);
    })
  );
}

private handle401(req, next) {
  if (this.refreshing) return this.refreshDone.pipe(switchMap(() => next.handle(this.addToken(req))));
  this.refreshing = true;
  this.refreshDone = new Subject();
  return this.authService.refresh().pipe(
    switchMap(res => {
      this.authService.setTokens(res.accessToken, res.refreshToken);
      this.refreshing = false;
      this.refreshDone.next(null);
      return next.handle(this.addToken(req));
    }),
    catchError(() => {
      this.refreshing = false;
      this.authService.clearTokens();
      this.router.navigate(['/login']);
      return throwError(() => new Error('Session expired'));
    })
  );
}
```

### 401 handling rules

1. On a `401` from any `/api/v2` call, call `POST /api/v2/auth/refresh` **once** with the stored refresh token.
2. If refresh succeeds, store the new `accessToken` + `refreshToken` (rotation), retry the original request **once** with the new bearer token.
3. If refresh fails (or no refresh token exists), clear tokens, redirect to the login view, and do **not** retry.
4. Never retry more than once — avoid infinite refresh loops.

### Token lifetime

- Access token: **15 minutes**. After that, any call returns `401` → use the refresh flow.
- Refresh token: rotates on every use. 30 days with `rememberMe`, otherwise 1 day. A `401 token_expired` means the refresh token is unknown, expired, or revoked → send the user to Login.

---

## 7. Error codes you will switch on

The complete mapping (live codes, framework-generated 400/413/415/500/503, and
the codes later phases add) is `errors.md`. The short list:

| `title` | HTTP | Meaning |
|---|---|---|
| `validation_failed` | 400 | see `errors` map |
| `bad_request` | 400 | malformed input not caught by validation |
| `not_found` | 404 | unknown id, not in your workspace, or (on password reset) no account with that email |
| `invalid_credentials` | 401 | wrong email or password (identical for both, on purpose) |
| `token_expired` | 401 | refresh token expired: send the user to Login |
| `invalid_current_password` | 400 | wrong current password on change |
| `email_taken` | 409 | register or profile update with an existing email |
| `unknown_model` | 400 | model id not in the catalogue; `detail` lists the valid ones |
| `dataset_invalid` | 409 | processing a dataset that is not `validated` |
| `dataset_not_processed` | 409 | dataset audit requested before processing completed |
| `payload_too_large` | 413 | upload over the limit |
| `unsupported_media_type` | 415 | not a CSV |
| `upstream_unavailable` | 503 | Python inference service or the weather provider is down |

An invalid algorithm on the existing prediction, loss and forecast endpoints is
`400 validation_failed` with `errors.algorithm`, not `unknown_model`. Handle both.
Rate limiting is `429` with `Retry-After`; key on the status, not a `title`.

---

## 8. Soiling ratio (derived) — Phase 4, P4-01

The dashboard charts soiling per panel per day. The model predicts `AC_POWER` from weather only
and has never seen a soiling label, so the soiling number is **derived**, not measured. The
derivation is written down here and in `SolarX.Domain.Soiling.SoilingPolicy` so it can be
replaced by a real sensor formula later.

### Formula (D1-a)

```
expected_kw(t)   = model(weather(t))                     # weather-only expectation
pr(t)            = clamp(actual_kw(t) / expected_kw(t), 0, 1.5)
soiling_ratio(d) = clamp01( 1 - weighted_mean(pr over daytime readings of day d) )
confidence(d)    = min(1, daytimeReadings / 48) * (1 - cloudCoverPenalty) * (1 - outagePenalty)
```

The divisor 48 matches the bundled/uploaded data's 30-minute cadence; more frequent readings are
allowed and the `min(1, ...)` term caps coverage at a full day. `cloudCoverPenalty` is the share
of daytime readings with cloud cover >= 60% and `outagePenalty` is the share classified as outages;
both are clamped to `[0, 1]`.

### Rules

- Only **daytime** readings (`irradiation > 0.05`) count — reuses `LossPolicy.StandbyIrradiationThreshold`.
- **Outage** readings (`actual <= 1.0 kW` while `expected > 0`) are excluded from the average: the
  shared 1.0 kW deadband treats small residual output as effectively off and keeps soiling aligned
  with the existing loss/audit classification; an inverter that is off is not a dirty panel.
- Readings in the **LossPolicy critical underperformance band** (`PR < 0.78`) are flagged `suspect`
  and excluded from the average: a 90% "soiled" day is a broken sensor, not dirt.
- Days with `confidence < 0.5` are stored but excluded from KPI averages.
- `PR > 1` (over-production) clamps soiling to 0. Zero usable daytime readings → confidence 0, ratio 0.

### UI copy

Show as **"derived from performance ratio, weather-corrected"**. The number is a proxy, not a
measurement; model bias shifts every ratio equally.

### Failure modes

| Situation | Result |
|---|---|
| Over-production (`PR > 1`) | Soiling clamps to 0 |
| No usable daytime readings | Confidence 0, ratio 0, day still stored |
| Low-confidence day (`< 0.5`) | Stored, excluded from KPI averages |
| Broken sensor (`PR < 0.78`) | Flagged `suspect`, excluded from average |

---

## 9. Retention policy

| Data | Retention | Notes |
|---|---|---|
| Readings | 24 months | Per `plant_id`, `source_key`, `timestamp`. Oldest rows pruned first. |
| Predictions | 24 months | Append-only history, scoped by user and workspace. |
| Dataset blobs | 30 days after delete | Soft-deleted dataset rows have their blob removed from local storage / S3 after 30 days. |
| Audit rows | Indefinite | Kept forever as the immutable audit trail. |
| Refresh tokens | 1 day (or 30 days with `rememberMe`) | Rotated on every use; revoked on logout and password change/reset. |

---

## 10. Things that will bite you

1. `inverterCount` has no default. Send it.
2. Omitted weather numbers are `0`, not "unknown". Send every field.
3. `plantId` is a string. Do not `parseInt` it.
4. `algorithm` must be one of `gradient-boosting`, `xgboost`, `random-forest`, `linear-regression`. Unknown → `400` listing the valid ids.
5. The audit response can be large (44 inverters × readings + 60 daily points). Render the table virtually, and do not re-fetch on every keystroke in the plant filter.
6. `availablePlants` can be empty on a bad CSV — handle it before rendering the select.
7. Analytics endpoints cap the range at 366 days; the scatter endpoint caps at 5,000 points and down-samples deterministically, so the same request returns the same points.

---

## 11. Cancelled by the user's decisions (10 Dec 2026)

Do not build these; they are not in `openapi.yaml` any more.

| Removed | Why |
|---|---|
| Email verification, OTP, 2FA | Explicitly cancelled. Sign up yields a usable account immediately. |
| `GET/PUT /settings/notifications` and the Notification preferences block in Settings | Cancelled. |
| `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/read-all` | Same. There is no notification bell in scope. |
| The two prototype links *Preview save error and recovery* and *Preview input validation example* | Prototype-only affordances. Real error handling stays. |

Still live and unaffected: the Cleaning recommendation screen (`/recommendations/cleaning`) — only its notification toggles went away, not the screen.

**Password reset is one anonymous call** (`POST /auth/password-reset`): email plus the new password twice, `204`, back to Login. There is no reset link, no token, no approval step and nothing emailed. The design's copy about a "reset link" must be replaced. On an unknown email the API returns `404 not_found` and the screen shows **"Email doesn't exist. Contact admin."** with a Back button — an explicit account disclosure the user accepted for the demo.

Be aware when you build it: this endpoint needs no authentication, so anyone who knows an email can set that account's password. That is the product decision (demo only), not an oversight — do not add a verification step on the client "to be safe", and do not assume the caller owns the address. On `204` every existing session for that account is revoked, so a user who was signed in elsewhere gets logged out.
