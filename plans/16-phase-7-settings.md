# Phase F7 · Settings

**Goal:** profile card (GET/PUT), change-password card (POST), workspace card — with the D8 notification block omitted and D7 preview links dropped.
**Depends on:** F3.
**Exit criteria:** profile update round-trips (display name + email, 409 on taken email); change-password handles no-op / wrong-current / policy-failure / success; workspace card shows live data; save states match the Figma variants (Saving, Success, Server error, Invalid details).

---

## TODO

- [x] **F7-01** `features/settings/settings-store.ts`: typed profile loading, profile save, and password-change status/error signals; reuses `AuthService.changePassword()` and `WorkspacesService`; preserves parsed API errors and field errors.
- [x] **F7-02** Profile card: "Profile information" + "Your account details."; fields Full name (displayName), Email; saving state; "Changes saved." auto-dismisses after 4s; maps 400/409 errors; network/5xx shows "Could not save. Please try again."; honest load failure with retry.
- [x] **F7-03** Change-password card: exact helper copy; accessible Show/Hide controls; client mismatch validation; API all-empty no-op; `invalid_current_password` copy; real field errors; clears after successful 204 and distinguishes no-op from an actual update.
- [x] **F7-04** Workspace card: live name, plan, panel count, plant count, formatted creation date and conditional DEMO chip; read-only with honest loading/unavailable/retry states.
- [x] **F7-05** **Not built:** notification preferences (D8) and the two preview links (D7). Verified absent in review and regression tests.
- [x] **F7-06** Replaced the `/settings` stub with a lazy-loaded Settings page; focused deterministic tests cover profile load/save, saving/success, API validation/conflict/network/server errors, password mismatch/no-op/wrong-current/success, workspace ready/unavailable, and absent D7/D8 affordances.

**Phase exit:** all four Figma Settings variants (Saving/Success/Server error/Invalid details) reachable from real responses.
