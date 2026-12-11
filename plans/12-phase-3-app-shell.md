# Phase F3 · App shell — header, sidebar, workspace identity

**Goal:** the authenticated shell every workspace screen lives in: header with live workspace chip + user link, primary workspace sidebar navigation + logout, page heading pattern, responsive drawer.
**Depends on:** F2 (session, guards).
**Exit criteria:** navigating between stub routes keeps the shell; logout clears session and lands on /login; tablet shows the drawer; workspace name renders from `GET /workspaces/current`.

---

## TODO

- [x] **F3-01** `shared/layout/app-shell/`: header + sidebar + `<router-outlet/>` structure per 05-screen-specs §1.2. Header: logo, wordmark 18/600, right cluster (workspace eyebrow from `workspaces/current.name` uppercased, `{{user.displayName}} · Settings` link). Completion: live authenticated shell displays the uppercase workspace name and the user's Settings link.
- [x] **F3-02** `core/workspaces/workspaces.service.ts` + small signal cache: `current()` → `GET /workspaces/current`, cached for the session (re-fetch on login/logout transitions). Spec: caching behavior. Completion: verified live `GET /api/v2/workspaces/current` returns 200 and workspace data is rendered in the shell.
- [x] **F3-03** Sidebar: primary workspace destinations (Dashboard, Upload dataset, Datasets, Model evaluation, Cleaning recommendations, Predictions, Loss assessment, Forecast, Settings) + "← Log out"; active state via `routerLinkActive` (bg `--sc-nav-active` r8). Dataset detail/audit and cleaning history remain contextual child routes reached from their parent screens.
- [x] **F3-04** Logout: POST /auth/logout (best-effort, ignore errors) → clear store → navigate /login. Spec: service called before clear.
- [x] **F3-05** `shared/layout/page-heading/`: title 30/600 + sub 14/400, optional actions slot. Used by every feature page.
- [x] **F3-06** Responsive drawer: < 1024 the sidebar hides behind "☰ Menu" (mobile header per design); drawer with overlay; close on route change and Escape. Spec: open/close signal.
- [x] **F3-07** Feature stub routes: dashboard/upload/models/settings/predictions/cleaning/forecast/loss/datasets each a placeholder page (page-heading + "in progress") so nav works end-to-end. (These are deleted per-phase as real screens land.)
- [x] **F3-08** `sc-empty-state` component (icon slot, title, sub, CTA slot) — used later by dashboard/upload/cleaning.

**Phase exit:** shell navigable with stubs; workspace chip live; logout flow works; drawer at 834 and 390.
