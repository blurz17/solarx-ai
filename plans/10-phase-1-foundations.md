# Phase F1 · Foundations — design system, API core, brand assets

**Goal:** everything the later phases build on: tokens, global styles, the typed API client with ProblemDetails mapping, the auth store skeleton, logo assets, app routing skeleton with guards, lint setup.
**Depends on:** nothing.
**Exit criteria:** `ng build` green with the app shell skeleton rendering an empty routed page; `ng test` green for core specs; tokens file complete and referenced by a demo page.

---

## TODO

### Design system

- [x] **F1-01** Record the D6 revision in the repo docs: `docs/00-gap-analysis.md` (D6 row + §1.3), `docs/AGENTS.md` §1 and §8, `docs/TODO.md` (Phase F block). Done 11 Dec 2026 alongside the scaffold + plans commit, at the user's direction.
- [x] **F1-02** Create `src/styles/_tokens.scss` with every token from `plans/01-design-system.md` §1–3 (colors, typography, spacing, radii, breakpoints as SCSS variables). Wire into `angular.json` `styles` array (global) alongside a `_reset.scss` and `_global.scss` (body font/bg, focus-visible ring `--sc-green-500`, ::selection).
- [ ] **F1-03** Install `@fontsource/inter` (400, 500, 600) and import weights in `styles.scss`; font-family stack `Inter, system-ui, sans-serif`.
- [ ] **F1-04** Brand assets: recreate the logo as `public/logo.svg` (rising-sun gold `#E7D48C` + solar panel `#173F35` vectors, 32×32) + `public/logo-white.svg` variant. Set favicon + `<title>SolarClean AI</title>` in `index.html`.
- [ ] **F1-05** Typography mixins: `@mixin sc-type($name)` mapping the scale in 01-design-system §2 (`display-lg` … `body-xs`, `label`, `button`, `eyebrow`, wordmark tokens). One SCSS partial, unit-checked by eye on a temporary token-preview route (removed before F2 merge or kept as dev-only route behind `environment.production === false`).

### API core

- [ ] **F1-06** `core/http/api-config.ts`: `API_BASE_URL` injection token, default `http://localhost:8000`, overridable per environment; `apiUrl(path)` helper joining `/api/v2`.
- [ ] **F1-07** `core/http/problem-details.ts`: `ApiError` model + parser per `plans/04-architecture.md` §4 (title mapping, status-derived fallback codes, `Retry-After`, network failure). Spec: `problem-details.spec.ts` — 10+ cases (all codes, 429 header, network, missing title, validation map).
- [ ] **F1-08** `core/http/api-client.ts`: typed wrapper over `HttpClient` (`get/post/put/del`) mapping errors through the parser to a typed `Result<T>`-like shape (throwing `ApiError` for catchError flows). Spec: `api-client.spec.ts` with `HttpTestingController`.
- [ ] **F1-09** `core/auth/auth-store.ts`: signals `accessToken`, `refreshToken`, `user`, `sessionStatus`; `setSession`, `clearSession` persisting to `localStorage` (key `sc.session`), `restore()` on creation. Spec: set/clear/restore + localStorage cleared key.
- [ ] **F1-10** `core/util/date-time.ts` + `number-format.ts`: `formatDate(yyyy-MM-dd)`, `formatDateTime(iso)`, `formatKw`/`formatKwh`/`formatPercent`/`formatRatio`, `formatInt` with thousands separators. Specs for each.
- [ ] **F1-11** `app.routes.ts` skeleton: empty routes with `authGuard`/`inverseAuthGuard` placeholders + redirect logic per 02-screen-flow §1; `provideRouter(routes, withComponentInputBinding())` in `app.config.ts`; `provideHttpClient(withInterceptors([]))` + `provideAnimations` (or nothing — zoneless needs no animations module; check).

### Tooling

- [ ] **F1-12** Add `angular-eslint` flat config; `ng lint` green. Rules: component/class naming, no `any` where avoidable, prefer signals, `@angular-eslint/no-input-rename` on.
- [ ] **F1-13** Unit test runner sanity: `ng test` runs the F1 specs (Vitest). Add `npm scripts`: `test`, `lint`, `build` (already present), `start` (port 4200).
- [ ] **F1-14** README for `frontend-ng/`: how to run (npm install, ng serve, needs API on 8000), folder map, pointer to `plans/`.

**Phase exit:** demo token-preview page shows tokens & type scale; API client specs green; guards compile; lint green.
