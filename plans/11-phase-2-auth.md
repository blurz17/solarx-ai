# Phase F2 · Auth — login, signup, forgot password + session plumbing

**Goal:** the full public surface with every Figma state wired to real API responses, plus the interceptor refresh flow. This phase proves the whole vertical (design system → API → state → navigation).
**Depends on:** F1 (tokens, API client, auth store).
**Exit criteria:** a fresh user can sign up → land on the (empty) dashboard shell; refresh-token rotation works across a 15-minute boundary in dev; every state in 02-screen-flow §3.1–3.3 is reproducible against the live API.

---

## TODO

### Session plumbing (before screens)

- [ ] **F2-01** `core/auth/auth.service.ts`: `login`, `register`, `refresh`, `logout`, `me`, `resetPassword`, `changePassword` — thin typed methods over the API client using the wire shapes in `plans/03-backend-gap-analysis.md` §2.1. Spec: request payload shape assertions.
- [ ] **F2-02** `core/auth/session-storage.ts` (or fold into auth-store if trivial): restore on bootstrap, `APP_INITIALIZER`-equivalent via `provideAppInitializer` — restore tokens, then `me()` validate → hydrate `user` signal; on 401 during bootstrap refresh once. Spec: restore + me-success + me-failure paths.
- [ ] **F2-03** `core/auth/auth.interceptor.ts`: bearer attach for `/api/v2` (except `/auth/login|register|refresh|password-reset`); 401 → single-flight refresh (share one in-flight refresh across concurrent 401s, queue retries), retry original once, failure ⇒ clear + navigate `/login` (with `returnUrl`). Spec: attach, single-flight (two 401s → one refresh call), retry-once, fail-clears (4 cases).
- [ ] **F2-04** `core/auth/auth-guard.ts`: `authGuard` (token present → allow; refresh attempt → allow/redirect), `inverseAuthGuard` (signed in → `/dashboard`). Spec: all four branches.
- [ ] **F2-05** `AuthShell` layout component (auth-split shell per 05-screen-specs §1.1): header, brand panel (static), form slot `<ng-content>`. Responsive: tablet/mobile collapse (story panel hidden < 1024).

### Shared UI (used by auth first)

- [ ] **F2-06** `sc-input`: label + control + helper/error slot + trailing Show/Hide control; states default/focus/filled/error/disabled; password masking; error text 12/400. ControlValueAccessor? → **NO** — use with reactive forms via `[formControlName]` on the native input only; the component is a wrapper. Spec: error state renders helper, Show toggles type.
- [ ] **F2-07** `sc-button`: primary/secondary/small; loading (disabled + wait copy); full-width. Spec: loading state disables and swaps label.
- [ ] **F2-08** `sc-alert`: variant info/error/success; single line + optional sub-line; role="alert". Spec: renders copy, no red (token check).
- [ ] **F2-09** `sc-toggle`: checkbox square + `✓`; checked state; used for Terms + Remember me. Spec: toggles.

### Login

- [ ] **F2-10** `features/auth/login/`: reactive form (email, password, rememberMe), state machine per 02-screen-flow §3.1, client validators (required, email format), submit → auth.service.login → session → navigate returnUrl ?? /dashboard.
- [ ] **F2-11** Login server states: `invalid_credentials` alert + link to /forgot-password; 429 + Retry-After countdown text; network alert. Input error styling on 401 (border `--sc-green-500`).
- [ ] **F2-12** Login spec: happy path navigates; 401 shows alert; 400 maps `errors.email`/`errors.password` to fields.

### Signup

- [ ] **F2-13** `features/auth/signup/`: reactive form (name, email, password, confirmPassword, termsAccepted), client validators (required, email, match, terms), submit → register.
- [ ] **F2-14** Signup server states: 409 `email_taken` → email field error; 400 → errors map to fields (password policy under password); submitting; network.
- [ ] **F2-15** Success card + silent login: on 201, store the typed credentials in memory only (never persisted beyond the navigation), call `login()`; on success → /dashboard; if the silent login fails (edge: password policy edge), route to /login with email prefilled via query param. Spec: register→login sequence asserted.
- [ ] **F2-16** Signup spec: happy path, 409 path, password-mismatch client error.

### Forgot password (D9)

- [ ] **F2-17** `features/auth/forgot-password/`: form (email, newPassword, confirmPassword), intro copy "Enter your email and set a new password.", button "Reset password".
- [ ] **F2-18** Forgot states: 404 → "Email doesn't exist. Contact admin." + Back link; 400 field errors; 204 → success card "Password updated" + local session clear + "Back to log in".
- [ ] **F2-19** Forgot spec: 404 copy asserted; 204 clears the store.

### Wiring

- [ ] **F2-20** Routes: `/login`, `/signup`, `/forgot-password` under `AuthShell` via route wrappers; `inverseAuthGuard`; app redirect logic; logout navigation from anywhere.

**Phase exit:** manual pass: signup → dashboard shell; wrong password → alert; unknown email reset → D9 copy; refresh rotation verified by shortening the access-token window locally (dev override or token tamper test).
