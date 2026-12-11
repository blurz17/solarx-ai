# Phase F2 · Auth — login, signup, forgot password + session plumbing

**Goal:** the full public surface with every Figma state wired to real API responses, plus the interceptor refresh flow. This phase proves the whole vertical (design system → API → state → navigation).
**Depends on:** F1 (tokens, API client, auth store).
**Exit criteria:** a fresh user can sign up → land on the (empty) dashboard shell; refresh-token rotation works across a 15-minute boundary in dev; every state in 02-screen-flow §3.1–3.3 is reproducible against the live API.

---

## TODO

### Session plumbing (before screens)

- [x] **F2-01** `core/auth/auth.service.ts`: `login`, `register`, `refresh`, `logout`, `me`, `resetPassword`, `changePassword` — thin typed methods over the API client using the wire shapes in `plans/03-backend-gap-analysis.md` §2.1. Spec: request payload shape assertions.
- [ ] **F2-02** `core/auth/session-storage.ts` (or fold into auth-store if trivial): restore on bootstrap, `APP_INITIALIZER`-equivalent via `provideAppInitializer` — restore tokens, then `me()` validate → hydrate `user` signal; on 401 during bootstrap refresh once. Spec: restore + me-success + me-failure paths. **Blocker:** those bootstrap branches are implemented but lack the required specs; live API was unavailable to verify them.
- [ ] **F2-03** `core/auth/auth.interceptor.ts`: bearer attach for `/api/v2` (except `/auth/login|register|refresh|password-reset`); 401 → single-flight refresh (share one in-flight refresh across concurrent 401s, queue retries), retry original once, failure ⇒ clear + navigate `/login` (with `returnUrl`). Spec: attach, single-flight (two 401s → one refresh call), retry-once, fail-clears (4 cases). **Blocker:** required interceptor specs and live refresh-rotation check are outstanding.
- [ ] **F2-04** `core/auth/auth-guard.ts`: `authGuard` (token present → allow; refresh attempt → allow/redirect), `inverseAuthGuard` (signed in → `/dashboard`). Spec: all four branches. **Blocker:** guard branch specs are outstanding.
- [x] **F2-05** `AuthShell` layout component (auth-split shell per 05-screen-specs §1.1): header, brand panel (static), form slot `<ng-content>`. Responsive: tablet/mobile collapse (story panel hidden < 1024).

### Shared UI (used by auth first)

- [ ] **F2-06** `sc-input`: label + control + helper/error slot + trailing Show/Hide control; states default/focus/filled/error/disabled; password masking; error text 12/400. ControlValueAccessor? → **NO** — use with reactive forms via `[formControlName]` on the native input only; the component is a wrapper. Spec: error state renders helper, Show toggles type. **Blocker:** a basic wrapper exists, but page fields are native and the shared input's states/Show-Hide are not implemented or tested.
- [ ] **F2-07** `sc-button`: primary/secondary/small; loading (disabled + wait copy); full-width. Spec: loading state disables and swaps label. **Blocker:** a basic button wrapper exists; variants/loading behavior and its spec are incomplete.
- [x] **F2-08** `sc-alert`: variant info/error/success; single line + optional sub-line; role="alert". Spec: renders copy, no red (token check).
- [ ] **F2-09** `sc-toggle`: checkbox square + `✓`; checked state; used for Terms + Remember me. Spec: toggles. **Blocker:** the pages currently use native checkboxes; the shared toggle is not completed/wired.

### Login

- [x] **F2-10** `features/auth/login/`: reactive form (email, password, rememberMe), state machine per 02-screen-flow §3.1, client validators (required, email format), submit → auth.service.login → session → navigate returnUrl ?? /dashboard.
- [ ] **F2-11** Login server states: `invalid_credentials` alert + link to /forgot-password; 429 + Retry-After countdown text; network alert. Input error styling on 401 (border `--sc-green-500`). **Blocker:** basic error copy is implemented, but countdown is not ticking and API-driven states could not be exercised because the local API did not become available.
- [ ] **F2-12** Login spec: happy path navigates; 401 shows alert; 400 maps `errors.email`/`errors.password` to fields. **Blocker:** component behavior exists, but the specified component tests are not written.

### Signup

- [ ] **F2-13** `features/auth/signup/`: reactive form (name, email, password, confirmPassword, termsAccepted), client validators (required, email, match, terms), submit → register. **Blocker:** form is present, but password-match form errors are not attached to the confirmation control and terms use a native checkbox rather than the specified toggle.
- [ ] **F2-14** Signup server states: 409 `email_taken` → email field error; 400 → errors map to fields (password policy under password); submitting; network. **Blocker:** main mappings are present, but not tested against API/component cases.
- [ ] **F2-15** Success card + silent login: on 201, store the typed credentials in memory only (never persisted beyond the navigation), call `login()`; on success → /dashboard; if the silent login fails (edge: password policy edge), route to /login with email prefilled via query param. Spec: register→login sequence asserted. **Blocker:** flow is implemented but the sequence assertion is missing.
- [ ] **F2-16** Signup spec: happy path, 409 path, password-mismatch client error. **Blocker:** specified component tests are not written.

### Forgot password (D9)

- [ ] **F2-17** `features/auth/forgot-password/`: form (email, newPassword, confirmPassword), intro copy "Enter your email and set a new password.", button "Reset password". **Blocker:** form/copy exist but required-field validation messages are incomplete for all password fields.
- [ ] **F2-18** Forgot states: 404 → "Email doesn't exist. Contact admin." + Back link; 400 field errors; 204 → success card "Password updated" + local session clear + "Back to log in". **Blocker:** error/success handlers exist but the live API is unavailable and full field-level tests are outstanding.
- [ ] **F2-19** Forgot spec: 404 copy asserted; 204 clears the store. **Blocker:** specified component tests are not written.

### Wiring

- [ ] **F2-20** Routes: `/login`, `/signup`, `/forgot-password` under `AuthShell` via route wrappers; `inverseAuthGuard`; app redirect logic; logout navigation from anywhere. **Blocker:** auth routes and guards are wired, but there is no logout UI/navigation yet; it belongs with the application shell in F3.

**Phase exit:** manual pass: signup → dashboard shell; wrong password → alert; unknown email reset → D9 copy; refresh rotation verified by shortening the access-token window locally (dev override or token tamper test).
