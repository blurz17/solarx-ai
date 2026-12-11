# SolarClean AI — Angular frontend

## Run locally

```powershell
npm install
npm start
```

The app serves at `http://localhost:4200`. API-backed features require the SolarX ASP.NET API at `http://localhost:8000` (base URL injectable via `API_BASE_URL`). Run `npm run build`, `npm test`, and `npm run lint` to verify the workspace.

## Folder map

- `src/app/core/` — API configuration and client, ProblemDetails handling, session state, and shared formatting utilities.
- `src/app/shared/` — feature-agnostic UI and layout components (added in later phases).
- `src/app/features/` — route-level product features (added in later phases).
- `src/styles/` — design tokens, typography mixins, reset, and global styles.
- `public/` — brand assets and favicon.

The implementation sequence and contracts are in the repository's [`plans/`](../plans/00-README.md), especially `plans/04-architecture.md` and `plans/10-phase-1-foundations.md`.

Dev dependencies: `@fontsource/inter` provides the approved offline font; `angular-eslint` supplies the flat lint setup; Vitest and jsdom are required by the Angular CLI unit-test builder because the scaffold had specs configured but no test-runner or DOM-environment packages.
