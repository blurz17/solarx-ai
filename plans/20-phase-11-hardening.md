# Phase F11 · Hardening, tests, production build, docs sync

**Goal:** everything that makes the frontend shippable and maintainable: route titles/meta, 404, error boundary, full unit coverage of core, production bundle check, docs sync with the repo contract.
**Depends on:** all previous phases.
**Exit criteria:** `ng build` production green under budget; `ng test` green; global error handler logs and shows a fallback; repo docs updated (D6 revision finalized, frontend-endpoints.md §5 state table synced with any new findings).

---

## TODO

- [x] **F11-01** Route titles: `title` on every route ("Dashboard · SolarClean AI", …) + `TitleStrategy` default.
- [x] **F11-02** NotFound page: public, brand-consistent ("Page not found" + "Back to dashboard/log in" depending on session).
- [x] **F11-03** Global error handler: `provideBrowserGlobalErrorListeners` already scaffolded — wire an ErrorHandler that logs (console in dev) and routes to an inline "Something went wrong" state without killing the zoneless app.
- [x] **F11-04** Session-expiry UX polish: the /login redirect after a failed refresh shows "Your session ended. Please log in again." (02-screen-flow §2), preserving returnUrl.
- [x] **F11-05** Unit-test sweep: every `core/` file has a focused spec; shared UI components and auth/dashboard/upload/settings/cleaning stores have behavior/state specs. Coverage target: statements ≥ 80% on `core/` + `shared/`. Measured **89.35% statement coverage** with `npm run test:coverage`; scope is `src/app/core/**/*.ts` + `src/app/shared/**/*.ts`, with no production files excluded.
- [x] **F11-06** Production build check: `ng build` — initial bundle is below 500 kB, feature routes remain lazy-loaded, and Cleaning style is now below the existing 4.00 kB warning budget after extracting the stylesheet and removing unused rules. No budget was raised or suppressed.
- [x] **F11-07** Environment config: `environment.ts` (dev: API `http://localhost:8000`) + production placeholder; documented in frontend-ng README — no secrets, ever.
- [x] **F11-08** Docs sync: §5 includes session expiry, 404, and global fallback mapping; D6 revision is marked complete; handover and root run instructions are synchronized. F10 waivers remain explicit and unchanged.
- [x] **F11-09** Final review pass: removed the unused stub page, checked task markers and console usage, and retained only scoped hardening changes.
- [x] **F11-10** Handover notes: `frontend-ng/README.md` includes install/run/build/test/lint, structure, plans pointer, environment configuration, and an add-a-screen recipe.

### Verification record (2026-12-11)

- `npm test`: **44 test files / 193 tests passed**.
- `npm run test:coverage`: **44 test files / 193 tests passed**; core + shared scope: **89.35% statements (1066/1193), 83.05% branches (495/596), 86.05% functions (179/208), 90.00% lines (567/630)**. Include patterns are `src/app/core/**/*.ts` and `src/app/shared/**/*.ts`; no source files in that scope are excluded. This exceeds the ≥80% statement target.
- `npm run lint`: passed.
- `npm run build`: passed with no budget warnings; initial raw bundle **336.86 kB** (transfer estimate **89.47 kB**), with lazy feature chunks. The Cleaning stylesheet is now below the 4.00 kB warning budget; the maximum error budget remains 8 kB.
- Coverage uses the Vitest-version-matched `@vitest/coverage-v8` dev dependency; it is test-only and does not affect the runtime bundle.

**Phase exit:** met. The production build is under configured budgets, tests and lint pass, the global error fallback is wired, coverage exceeds 80% statements in core/shared, and the documentation handover is synchronized. F10’s separately documented manual-check waivers remain waivers, not passed results.
