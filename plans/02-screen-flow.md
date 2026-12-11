# 02 · Screen Flow — routes, navigation, state machines

Route map, navigation flows, and the per-screen state machines. Every state named here appears in a phase TODO file; every state maps to a real API response (divergence table + wire shapes in `03-backend-gap-analysis.md`).

---

## 1. Route map

```
/                       → redirect: /login when signed out, /dashboard when signed in
/login                  → LoginPage          (public, inverseAuthGuard)
/signup                 → SignupPage         (public, inverseAuthGuard)
/forgot-password        → ForgotPasswordPage (public, inverseAuthGuard)

/dashboard              → DashboardPage      (authGuard)
/upload                 → UploadPage         (authGuard)      — the wizard entry
/datasets               → DatasetsPage       (authGuard)      — list of uploads
/datasets/:id           → DatasetDetailPage  (authGuard)      — status + checks + preview
/datasets/:id/audit     → DatasetAuditPage   (authGuard)      — audit result view
/models                 → ModelsPage         (authGuard)
/settings               → SettingsPage       (authGuard)
/cleaning               → CleaningPage       (authGuard)
/cleaning/history       → CleaningHistoryPage(authGuard)
/predictions            → SimulatorPage      (authGuard)
/loss-assessment        → LossAssessmentPage (authGuard)
/forecast               → ForecastPage       (authGuard)
**                      → NotFoundPage (public)
```

- Public routes wrap in `AuthLayoutComponent` (the split brand shell).
- App routes wrap in `AppLayoutComponent` (header + sidebar).
- All feature routes lazy-loaded via `loadComponent`.
- Route titles: "Login · SolarClean AI" etc. (set in phase F11; route `title` property).
- `authGuard`: token store has an access token → allow; otherwise attempt refresh → still failing → redirect `/login` with `returnUrl`.
- `inverseAuthGuard`: signed in → redirect `/dashboard`.

## 2. Navigation flows

```
signup ──register 201──▶ silent login ──200──▶ /dashboard
signup ──register 409──▶ stay (email_taken inline error)
login  ──200──▶ /dashboard (or returnUrl)
login  ──401 invalid_credentials──▶ stay (form alert)
login  ──429──▶ stay (rate limit alert + retry countdown)
login  ──400──▶ stay (field errors)
forgot ──204──▶ success card → "Back to log in" → /login
forgot ──404 not_found──▶ stay ("Email doesn't exist. Contact admin." + Back)
dashboard sidebar: Dashboard | Upload dataset | Datasets | Model evaluation | Cleaning recommendations | Predictions | Loss assessment | Forecast | Settings
header profile → /settings; "← Log out" → POST /auth/logout → /login
session-expired (401 + refresh failed) → /login (returnUrl breadcrumb; message "Your session ended. Please log in again.")
```

---

## 3. State machines

### 3.1 Login (`features/auth/login`)

| State | Trigger | UI |
|---|---|---|
| `idle` | initial | empty fields, button enabled |
| `invalid` (client) | submit with empty/invalid fields | field-level errors: "Email is required." / "Password is required." / "Please enter a valid email address." |
| `submitting` | POST /auth/login in flight | button label "Please wait. Submission is temporarily disabled." (disabled) |
| `credentials-error` | 401 `invalid_credentials` | form alert "Invalid email or password." + sub "Check your details and try again, or reset your password." (link → /forgot-password); input borders `#4D8B70` |
| `rate-limited` | 429 | alert "Too many attempts. Please try again in a moment." (+ `Retry-After` countdown if present) |
| `success` | 200 | store tokens → navigate /dashboard |
| `offline` | network error | alert "Can't reach the server. Check your connection." |

### 3.2 Sign up (`features/auth/signup`)

| State | Trigger | UI |
|—--|---|---|
| `idle` | initial | — |
| `invalid` (client) | empty fields, password mismatch, terms unchecked | field errors: "Name is required.", "Email is required.", "Password is required.", "Please confirm your password.", "Terms and Conditions must be accepted.", "Confirm Password must match Password." |
| `server-invalid` | 400 validation_failed | map `errors` map → fields |
| `submitting` | POST /auth/register | button disabled + wait text |
| `email-taken` | 409 `email_taken` | email field error "An account with this email already exists." |
| `success` | 201 | success card "Account created" / "Your example account is ready. Continue to explore your workspace." → button "Continue to dashboard" (fires silent login) |
| `offline` | network | as login |

### 3.3 Forgot password (`features/auth/forgot`)

| State | Trigger | UI |
|---|---|---|
| `idle` | initial | email + newPassword + confirmPassword (D9) |
| `invalid` (client) | empty / invalid email / mismatch | field errors |
| `server-invalid` | 400 | map errors (e.g. `errors.confirmPassword`, password policy messages) |
| `submitting` | POST /auth/password-reset | "Sending…" + wait text |
| `unknown-email` | 404 `not_found` | alert **"Email doesn't exist. Contact admin."** + "Back to log in" link |
| `success` | 204 | success card "Password updated" / "Your password has been reset and all other sessions signed out." → "Back to log in" |

### 3.4 Upload wizard (`features/datasets`)

```
choose-file → selected → uploading(POST 202) → validating(poll) ─ validated ─┐
                                                └─ invalid (checks) ─ retry/cancel
                                                                              POST process
processing(poll) ── processed ──▶ audit view                                    └─ failed
terminal errors any time: 413 too large, 415 unsupported, 503 upstream, network
```

The 10 Figma states map: No file selected, Selected file, Uploading, Uploaded (202 received), Validating, Validated, No file (re-entry), Unsupported format (415), Too large (413), Upload failed (network/500), Server error (503). Poll cadence 2 s; stop on terminal; 5-minute cap → "taking longer than expected".

### 3.5 Polling service (shared kernel)

`PollingService` in `core/http`: `poll(url, {interval: 2000, stop: (resp) => terminal(status), cap: 5 min})` returning a signal. Cancelled on component destroy or manual cancel. Used by upload wizard + process monitor.

### 3.6 Settings save (`features/settings`)

idle → saving (PUT) → success (inline confirmation "Changes saved.") | invalid (400 errors map) | email-taken (409) | server-error (5xx alert). Change-password card: same machine + `invalid_current_password` 400.

### 3.7 Model evaluation (`features/models`)

idle → loading (GET) → ready | error. Active model: idle → saving (PUT) → refreshed | `unknown_model` 400 (list valid ids from `detail`).

---

## 4. Session lifecycle

```
bootstrap: restore tokens from localStorage → GET /auth/me (validate) → hydrate user signal
expiry: any /api/v2 401 → single-flight refresh → retry original once → fail ⇒ clear + /login
login: store {accessToken, refreshToken, expiresIn} + user
logout: POST /auth/logout {refreshToken} (best effort) → clear → /login
password reset 204: clear local session (it was revoked server-side)
```
