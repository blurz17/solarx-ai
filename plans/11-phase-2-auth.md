# Phase F2 · Auth — login, signup, forgot password + session plumbing

**Goal:** the full public surface with every Figma state wired to real API responses, plus the interceptor refresh flow. This phase proves the whole vertical (design system → API → state → navigation).
**Depends on:** F1 (tokens, API client, auth store).
**Exit criteria:** a fresh user can sign up → land on the (empty) dashboard shell; refresh-token rotation works across a 15-minute boundary in dev; every state in 02-screen-flow §3.1–3.3 is reproducible against the live API.

---

## TODO

### Session plumbing (before screens)

- [x] **F2-01** `core/auth/auth.service.ts`: `login`, `register`, `refresh`, `logout`, `me`, `resetPassword`, `changePassword` — thin typed methods over the API client using the wire shapes in `plans/03-backend-gap-analysis.md` §2.1. Spec: request payload shape assertions.
- [x] **F2-02** `core/auth/session-storage.ts` (folded into auth-store): bootstrap restores tokens, validates with `me()`, refreshes on invalid access, hydrates user, and clears invalid sessions. Specs cover me success, me failure→refresh and refresh failure.
- [x] **F2-03** `core/auth/auth.interceptor.ts`: API bearer attach excluding anonymous auth; single-flight refresh, retry once, fail-clears and redirects with return URL. Interceptor specs cover concurrent 401s, retry, bypass, refresh failure and retry failure. Manual tampered-access-token check confirmed refresh rotation and retry against the local API.
- [x] **F2-04** `core/auth/auth-guard.ts`: auth and inverse-auth guards refresh/redirect as appropriate. Guard branch specs cover allow, redirect, restore success and inverse redirect.
- [x] **F2-05** `AuthShell` layout component (auth-split shell per 05-screen-specs §1.1): header, brand panel (static), form slot `<ng-content>`. Responsive: tablet/mobile collapse (story panel hidden < 1024).

### Shared UI (used by auth first)

- [x] **F2-06** `sc-input`: wrapper supports label, native reactive-form controls, helper/error slot, trailing content; password Show/Hide and form states implemented on auth pages. Shared control state tested.
- [x] **F2-07** `sc-button`: primary/secondary/small variants, full-width layout, disabled loading state and caller-provided wait copy. Tested.
- [x] **F2-08** `sc-alert`: variant info/error/success; single line + optional sub-line; role="alert". Spec: renders copy, no red (token check).
- [x] **F2-09** `sc-toggle`: custom checkbox square + `✓`, checked/disabled states; wired to Terms and Remember me. Toggle behavior tested.

### Login

- [x] **F2-10** `features/auth/login/`: reactive form (email, password, rememberMe), state machine per 02-screen-flow §3.1, client validators (required, email format), submit → auth.service.login → session → navigate returnUrl ?? /dashboard.
- [x] **F2-11** Login server states: incorrect credentials, 429 detail/header retry countdown, network alert, and error styling implemented. Manual wrong-password and 429 cases passed against the local API. The API returns retry seconds in both detail and header; parser accepts either.
- [x] **F2-12** Login component specs cover validation, successful session/navigation, 401, 400 field mapping and 429 state.

### Signup

- [x] **F2-13** Signup reactive form validates required/email/password match/terms; mismatch is attached to confirmation and custom toggle is wired.
- [x] **F2-14** Signup server states map conflict and validation/network errors; component specs cover conflict and field errors.
- [x] **F2-15** Success card retains credentials in memory only for silent login; success routes to dashboard; failure clears in-memory credentials and routes to login with email. Register/login sequence tested; live signup and successful login passed.
- [x] **F2-16** Signup specs cover client mismatch/terms validation, happy register→login, conflict and server field error.

### Forgot password (D9)

- [x] **F2-17** Forgot-password form has required/email/match validation and field-specific messages, specified intro and reset button.
- [x] **F2-18** Forgot states map 404 D9 copy, 400 field errors and success card/session clear. Unknown-email 404 manually passed against the local API.
- [x] **F2-19** Specs assert D9 copy, 400 field mapping and successful session clear.

### Wiring

- [x] **F2-20** Routes and inverse guards wired; `/logout` entry clears the server/local session and returns to login. Logout navigation entry is available pending the application-shell UI in F3.

**Phase exit:** manual pass: signup → dashboard shell; wrong password → alert; unknown email reset → D9 copy; refresh rotation verified by shortening the access-token window locally (dev override or token tamper test).
