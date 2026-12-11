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
- [ ] **F11-05** Unit-test sweep: every `core/` file has a focused spec; shared UI components and auth/dashboard/upload/settings/cleaning stores have behavior/state specs. Coverage target: statements ≥ 80% on `core/` + `shared/`. — BLOCKED: Vitest coverage reporter is not installed/configured; `npm ls @vitest/coverage-v8 @vitest/coverage-istanbul --depth=0` is empty. Do not claim a percentage without user-approved dependency/tooling resolution.
- [x] **F11-06** Production build check: `ng build` — initial bundle is below 500 kB, feature routes remain lazy-loaded, and Cleaning style is now below the existing 4.00 kB warning budget after extracting the stylesheet and removing unused rules. No budget was raised or suppressed.
- [x] **F11-07** Environment config: `environment.ts` (dev: API `http://localhost:8000`) + production placeholder; documented in frontend-ng README — no secrets, ever.
- [x] **F11-08** Docs sync: §5 includes session expiry, 404, and global fallback mapping; D6 revision is marked complete; handover and root run instructions are synchronized. F10 waivers remain explicit and unchanged. F11 is not ticked in the master phase summary because F11-05 remains blocked.
- [x] **F11-09** Final review pass: removed the unused stub page, checked task markers and console usage, and retained only scoped hardening changes.
- [x] **F11-10** Handover notes: `frontend-ng/README.md` includes install/run/build/test/lint, structure, plans pointer, environment configuration, and an add-a-screen recipe.

### Verification record (2026-12-11)

- `npm test`: **44 test files / 193 tests passed**.
- `npm run lint`: passed.
- `npm run build`: passed with no budget warnings; initial raw bundle **336.86 kB** (transfer estimate **89.47 kB**), with lazy feature chunks. The Cleaning stylesheet is now below the 4.00 kB warning budget; the maximum error budget remains 8 kB.
- Coverage: no coverage reporter/package is configured; `npm ls @vitest/coverage-v8 @vitest/coverage-istanbul --depth=0` is empty. The ≥80% `core/` + `shared/` percentage cannot be measured without adding coverage tooling, so it is not claimed. A focused spec exists for each audited core file; shared components and named stores have focused behavior/state tests.
- Smallest safe resolution: approve adding the Vitest-version-matched `@vitest/coverage-v8` dev dependency (no runtime bundle impact), configure the Angular/Vitest test runner to include `src/app/core/**` and `src/app/shared/**`, then measure the statement threshold and add focused tests only where uncovered behavior warrants them. No reporter dependency was added without that approval.

**Phase exit:** **Not yet met.** F11-05 coverage percentage is unmeasured because coverage tooling is unavailable. All other scoped F11 implementation/docs work is complete; resolve that blocker before ticking Phase F11 in `docs/TODO.md`.
