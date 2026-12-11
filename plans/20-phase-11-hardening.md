# Phase F11 · Hardening, tests, production build, docs sync

**Goal:** everything that makes the frontend shippable and maintainable: route titles/meta, 404, error boundary, full unit coverage of core, production bundle check, docs sync with the repo contract.
**Depends on:** all previous phases.
**Exit criteria:** `ng build` production green under budget; `ng test` green; global error handler logs and shows a fallback; repo docs updated (D6 revision finalized, frontend-endpoints.md §5 state table synced with any new findings).

---

## TODO

- [ ] **F11-01** Route titles: `title` on every route ("Dashboard · SolarClean AI", …) + `TitleStrategy` default.
- [ ] **F11-02** NotFound page: public, brand-consistent ("Page not found" + "Back to dashboard/log in" depending on session).
- [ ] **F11-03** Global error handler: `provideBrowserGlobalErrorListeners` already scaffolded — wire an ErrorHandler that logs (console in dev) and routes to an inline "Something went wrong" state without killing the zoneless app.
- [ ] **F11-04** Session-expiry UX polish: the /login redirect after a failed refresh shows "Your session ended. Please log in again." (02-screen-flow §2), preserving returnUrl.
- [ ] **F11-05** Unit-test sweep: every `core/` file has a spec; every shared UI component has a state spec; store specs for auth/dashboard/upload/settings/cleaning. Coverage target: statements ≥ 80% on `core/` + `shared/`.
- [ ] **F11-06** Production build check: `ng build` — budgets respected (initial ≤ 500 kB, component styles sane); lazy chunks per feature verify in the output; no `console.*` (lint rule `no-console` except error).
- [ ] **F11-07** Environment config: `environment.ts` (dev: API `http://localhost:8000`) + `environment.development.ts`/production placeholder; document the config point in frontend-ng README (F1-14) — no secrets, ever.
- [ ] **F11-08** Docs sync: `docs/api/frontend-endpoints.md` §5 state table — add any state mapping discovered during the build; `docs/00-gap-analysis.md` D6 revision marked done; `docs/TODO.md` Phase F block ticked; `README.md` repo root gains the frontend-ng run instructions (with the API + Python service steps).
- [ ] **F11-09** Final review pass: dead code, unused SCSS tokens, TODO(P…)/TODO(F…) markers all referencing plan task ids, no commented-out code (AGENTS.md style).
- [ ] **F11-10** Handover notes: `frontend-ng/README.md` final form — run, build, test, structure, plans/ pointer, "where to add a screen" recipe.

**Phase exit:** production-ready bundle + complete docs; the repo contract (AGENTS.md definition of done) satisfied for the frontend work.
