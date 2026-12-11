# SolarClean AI — Angular frontend

## Install and run

```powershell
npm install
npm start
```

The app serves at `http://localhost:4200`. API-backed features require the SolarX ASP.NET API at `http://localhost:8000` (base URL injectable via `API_BASE_URL`). Run `npm run build`, `npm test`, and `npm run lint` to verify the workspace.

For live API-backed pages, start the API and its Python inference dependency using the repository's authoritative service setup instructions in the root [`README.md`](../README.md); the Angular client uses port 4200 and the API uses port 8000. Database-backed API work also requires PostgreSQL 16 as described in [`docs/03-phase-2-persistence.md`](../docs/03-phase-2-persistence.md).

## Commands

Run from `frontend-ng/`:

```bash
npm install
npm start          # development server at http://localhost:4200
npm run build      # production build (default configuration)
npm test           # Vitest unit tests through Angular CLI
npm run lint       # Angular ESLint
```

Coverage tooling is not configured in the project; `npm test` reports test results, not coverage percentages. See F11-05 in `plans/20-phase-11-hardening.md` for the tooling limitation.

## API URL configuration

`src/environments/environment.ts` provides the development API base URL (`http://localhost:8000`). Production builds replace it with `src/environments/environment.production.ts`; change `apiBaseUrl` to the deployment API origin before building/releasing. These files contain public configuration only, never secrets. The `API_BASE_URL` injection token and `apiUrl()` helper preserve the `/api/v2` URL behavior and can be overridden in tests/providers.

## Folder map

- `src/app/core/` — API configuration and client, ProblemDetails handling, session state, and shared formatting utilities.
- `src/app/shared/` — feature-agnostic UI controls, charts, and application/auth layouts.
- `src/app/features/` — route-level pages and feature stores/services; each page route is lazy-loaded.
- `src/app/core/` — singleton auth/session, API and HTTP handling, workspace service, global errors, route title strategy, and formatting utilities.
- `src/styles/` — design tokens, typography mixins, reset, and global styles.
- `src/environments/` — development and production API origins.
- `public/` — brand assets and favicon.

The implementation sequence and contracts are in the repository's [`plans/`](../plans/00-README.md), especially `plans/04-architecture.md` and the task lists `plans/10-phase-1-foundations.md` through `plans/20-phase-11-hardening.md`.

## Add a screen

1. Add a standalone page under the appropriate `src/app/features/<feature>/` folder, following the signals, `OnPush`, and SCSS/token patterns in that feature.
2. Add a lazy `loadComponent` route with a human-readable `title` in `src/app/app.routes.ts`; retain the existing auth guard/layout conventions.
3. Add navigation only where the screen belongs in the existing shell, and use existing API services/contracts rather than inventing response states.
4. Add focused page/store/service tests beside the implementation. For route changes, verify the title and guard/navigation behavior too.
5. Run `npm test`, `npm run build`, and `npm run lint`; update the relevant phase checklist in `plans/` in the same commit.

Dev dependencies: `@fontsource/inter` provides the approved offline font; `angular-eslint` supplies the flat lint setup; Vitest and jsdom are required by the Angular CLI unit-test builder because the scaffold had specs configured but no test-runner or DOM-environment packages.
