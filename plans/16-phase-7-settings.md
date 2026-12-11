# Phase F7 · Settings

**Goal:** profile card (GET/PUT), change-password card (POST), workspace card — with the D8 notification block omitted and D7 preview links dropped.
**Depends on:** F3.
**Exit criteria:** profile update round-trips (display name + email, 409 on taken email); change-password handles no-op / wrong-current / policy-failure / success; workspace card shows live data; save states match the Figma variants (Saving, Success, Server error, Invalid details).

---

## TODO

- [ ] **F7-01** `features/settings/settings-store.ts`: `profile` resource (GET), `saveProfile` (PUT) with status machine, `changePassword` (POST) with its own machine; error mapping per 02-screen-flow §3.6.
- [ ] **F7-02** Profile card: "Profile information" + "Your account details."; fields Full name (displayName), Email; Save button; states: saving (button loading), success ("Changes saved." inline alert, auto-dismiss 4s), 400 → field errors, 409 email_taken → email field, network/5xx → alert "Could not save. Please try again."
- [ ] **F7-03** Change-password card: "Change password" + "Leave these fields empty to keep your current password."; Current/New/Confirm fields with Show/Hide; client match validation; 400 `invalid_current_password` → "Your current password is incorrect."; empty submit = no-op → success message; success clears fields + "Password updated."
- [ ] **F7-04** Workspace card: from `workspaces.service.current()` — name, plan, panel count, plant count, created (formatted), "DEMO" chip when isDemo. Read-only.
- [ ] **F7-05** **Not built:** notification preferences (D8) and the two preview links (D7). Verified absent in review.
- [ ] **F7-06** Settings page spec: profile save round-trip, email_taken path, change-password invalid_current_password copy.

**Phase exit:** all four Figma Settings variants (Saving/Success/Server error/Invalid details) reachable from real responses.
