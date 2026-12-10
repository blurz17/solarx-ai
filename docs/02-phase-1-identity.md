# Phase 1 — Identity, sessions, password

**Goal:** the Login, Sign up and Forgot password screens work against a real backend, and every later phase can put `[Authorize]` on its endpoints.
**Prereqs:** P0-01 (D2 answered). **Blocks:** phases 2-7.

## Scope changes from the 10 Dec decisions

| Decision (user, 10 Dec 02:19 and 02:23) | Effect here |
|---|---|
| No mail system, no external integrations | No `IEmailSender`, no SMTP, no reset links, no verification codes. |
| OTP cancelled | No 2FA, no email verification, no `emailVerified` gate. Sign up yields a usable account immediately, matching "Account created → Continue to dashboard". |
| "خلي اي حد يقدر يغير باسوورده مش محتاجين auth" | Password reset is a **single unauthenticated endpoint**: email + new password + confirm, done. No approval step, no token, no mail. |
| Notifications cancelled | Nothing in this phase depends on it. |

### Password reset: the recorded decision, and its one condition

The user was shown the risk and chose it anyway: anyone can set any account's password from the Forgot password screen by typing that email and a new password twice. This plan implements exactly that. Do not add an approval step, a token, a security question or a hidden verification "to be safe" — that would override his decision, not implement it.

**It is acceptable for a demo only.** Before this product has real users, or real data behind an account, this endpoint must be revisited: it is the single most abusable route in the API, because it lets an unauthenticated caller take over any account whose email they know. The replacement is a proof of ownership: an admin-approved request row (the design drafted in the 02:22 revision of this file) or an emailed single-use token. Record that follow-up in the ticket tracker, not just here.

What the build must still do, because none of it blocks the decision and all of it is cheap:
- Rate limit the endpoint (5 / hour / email, 20 / hour / IP) and return `429` with `Retry-After`.
- Log every attempt: timestamp, IP, target email, outcome. An abused endpoint that leaves no trace is worse than one that does.
- Revoke all refresh tokens for the user on success, so a stolen session does not survive a reset.
- Validate `confirmPassword` and the password policy server-side (not only in the UI).

## Design notes

- **No ASP.NET Core Identity UI.** Use `Microsoft.AspNetCore.Identity`'s `PasswordHasher<T>` with our own small tables. If the team prefers full Identity, keep these endpoints identical and swap the store.
- **Tokens:** short-lived JWT access token (15 min) + rotating refresh token (30 days, hashed at rest).
- **Change password** (signed in) mirrors the design copy: *"Leave these fields empty to keep your current password."* Empty or omitted fields are a valid no-op returning `204`. It verifies the current password against the database.
- **Existing endpoints stay anonymous in this phase.** Flipping auth on `/predictions`, `/loss-assessments`, `/audits`, `/forecasts`, `/models` would break anonymous callers, including the reference React app. That flip is **P7-07**, once the Angular client is ready.
- **Password policy:** minimum 10 characters, no composition rules (NIST-style), reject the top-1000 common passwords (bundled list). Same policy on sign up, change and reset. Expose it to the UI as static text, not an endpoint.
- **Rate limits:** login 10 / 5 min / IP and 5 / 15 min / email; reset 5 / hour / email and 20 / hour / IP.

## Implementation decisions recorded during the build

- **Workspace at sign-up.** Register creates one workspace and an `owner` membership in the same transaction. Its name is `"{displayName}'s farm"`, or `Personal workspace` when no display name was given. `is_demo = true` describes the seeded demo data (phase 2), not the account.
- **Password policy.** Minimum 10 characters with no composition rules, and the bundled SecLists top-1000 list is rejected case-insensitively (`src/SolarX.Domain/Identity/common-passwords.txt`). The same policy applies to sign-up, change and reset.
- **Remember me.** `rememberMe: true` gives the documented 30-day rotating refresh token; `false` or an omitted field gives a 1-day token. The access token is 15 minutes either way, and refresh tokens still rotate and revoke on use.
- **Lockout.** Five failed logins lock the account for 15 minutes. A locked or inactive account still answers `401 invalid_credentials`, so the endpoint does not disclose account state.
- **Refresh rotation.** Refresh revokes the presented token, links it to its replacement through `replaced_by_id`, and keeps the original lifetime, so a 1-day session cannot grow into a 30-day one. Any unknown, expired or revoked token answers `401 token_expired`.
- **Logout.** Logout is idempotent and revokes by refresh token; `?all=true` revokes every active session of that token's owner. An unknown token still returns `204`.
- **Bearer authentication.** JwtBearer validates the HS256 token with the same key and issuer/audience that sign it. Only `/auth/me` carries `[Authorize]`; the pre-existing v2 endpoints stay anonymous for the demo. A 401 is returned as `problem+json` with `title: unauthorized` so the Angular interceptor can refresh and retry once.
- **Rate limiting is in-memory.** The fixed-window counters reset when the process restarts and are not shared between instances. That is accepted for the demo; a distributed store is the upgrade path.
- **No auth golden fixtures.** `tests/golden` stays the v1 regression net for deterministic ML and audit responses. Auth responses carry generated tokens and ids, so they are covered by PostgreSQL-backed integration tests plus the OpenAPI contract instead.

## Endpoints

```http
POST /api/v2/auth/register
{ "email": "alex@solarclean.demo", "password": "...", "displayName": "Alex" }
201 { "userId": "...", "email": "...", "displayName": "...", "workspaceId": "...", "roles": ["owner"] }
409 { "title": "email_taken", "detail": "..." }

POST /api/v2/auth/login
{ "email": "...", "password": "...", "rememberMe": true }
200 { "accessToken": "...", "expiresIn": 900, "refreshToken": "...", "user": { ... } }
401 title=invalid_credentials   (deliberately identical for unknown email and wrong password)
429 + Retry-After

POST /api/v2/auth/refresh   { "refreshToken": "..." }  → 200 new pair | 401 token_expired
POST /api/v2/auth/logout    { "refreshToken": "..." }  → 204   (?all=true revokes every session)
GET  /api/v2/auth/me                                   → 200 user + workspace summary

POST /api/v2/auth/reset-password   (anonymous, by decision — SECURITY-DEBT(D9))
{ "email": "...", "newPassword": "...", "confirmPassword": "..." }
204   password replaced, all sessions revoked, lockout cleared
404   title=not_found  (no account with that email)
400   validation_failed  (confirm mismatch, or the policy fails)

POST /api/v2/auth/change-password          (signed in)
{ "currentPassword": "...", "newPassword": "..." }        → 204, other sessions revoked
{ }                                                       → 204, no-op (design: empty fields keep the current password)
{ "currentPassword": "wrong", "newPassword": "..." }      → 400 title=invalid_current_password
{ "currentPassword": "...", "newPassword": "short" }      → 400 validation_failed

POST /api/v2/auth/password-reset           (anonymous, by decision)
{ "email": "...", "newPassword": "...", "confirmPassword": "..." }
204   password replaced for that account, all its sessions revoked
404   title=not_found  (no account with that email — a clear error for a typo beats pretending it worked)
400   validation_failed  (confirmPassword mismatch, or the policy fails)
429   too many attempts
```

Cancelled by decision: email verification, OTP, 2FA. There is no `/auth/password-reset-request`, no approval row, no token: the direct endpoint above is the whole flow.

## Schema

```
users(id, email_normalized UNIQUE, email_display, password_hash, display_name,
      created_at, last_login_at, is_active, failed_login_count, locked_until)
refresh_tokens(id, user_id, token_hash, issued_at, expires_at, revoked_at, replaced_by_id, device_label, ip)
```

No `email_verified_at`, no reset tokens, no reset-request table.

## Tasks

P1-01 … P1-06, P1-08 … P1-12 in `TODO.md`. **P1-07 is cancelled** (it was the request/approval step).

## Acceptance

- Login and Sign up can be built with zero mocks: `required fields` → 400 with `errors`, `invalid email` → 400, `incorrect credentials` → 401 `invalid_credentials`, `submitting` → in-flight, `server error` → 500/503 ProblemDetails, `account created` → 201.
- Forgot password: a valid email + a matching pair of new passwords returns `204` and the new password works at Login; an unknown email returns `404`; a confirm mismatch returns `400` and does not change the password; every attempt is in the log; a 6th attempt within an hour returns `429`.
- Change password: correct current password changes it and revokes other sessions; empty body is a no-op; wrong current password returns `invalid_current_password`.
- No endpoint sends an email. Grep for `SmtpClient`, `IEmailSender`, `MailMessage` must return nothing.
- A `// SECURITY-DEBT(D9):` comment sits on the reset action, pointing at this section.

## Out of scope

Email verification, SSO/OAuth, 2FA, OTP, roles beyond `owner`, invites, and — by explicit decision — any proof of ownership on password reset. Revisit the last one before real users; see above.
