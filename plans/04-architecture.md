# 04 · Architecture — frontend-ng internals

How the Angular 22 workspace is organised, how state flows, how the API is accessed, how charts render, how it is tested. Companion to the repo-root `AGENTS.md` (C# rules) — this file is the frontend-side contract.

---

## 1. Stack & workspace config

| Item | Choice | Note |
|---|---|---|
| Angular | 22.3, standalone components, zoneless | scaffolded 2026-12-11 with `--zoneless --strict --style scss --prefix sc --file-name-style-guide 2025 --skip-tests` (specs re-enabled per file below) |
| State | signals only — no NgRx, no Akita | The app is request/response-shaped; stores are per-domain services with signals |
| Forms | template-driven with small model objects, or reactive forms? → **reactive forms** for auth/settings (field-level server error mapping is natural), template-driven nowhere | Wait — decision: **Angular reactive forms** for every form (login, signup, forgot, settings, simulator, loss, forecast params). Server `errors` maps map onto `form.controls[i].setErrors({server: msg})`. |
| HTTP | `provideHttpClient(withInterceptors([...]))` | functional interceptors |
| Charts | custom SVG components | D-09 |
| Styling | SCSS, BEM-ish flat selectors, tokens in `styles/_tokens.scss`, global resets in `styles.scss` | one global stylesheet + component styles |
| Fonts | self-hosted Inter via `@fontsource/inter` (weights 400/500/600) | offline dev |
| Port | 4200 (Angular dev server default; CORS already allows it) | |
| Tests | Vitest (bundled by the CLI) + Angular Testing Library? → **Vitest + `@testing-library/angular`** for component tests; specs per service + store + chart math | no Karma |
| Lint | `ng lint` with the Angular ESLint builder? → add `angular-eslint` in F1 | flat config |

Zoneless specifics: no `setTimeout`-based state; all async flows land in signals or `toSignal`/`resource`/`rxResource`. Polling uses the `PollingService` (interval via `setInterval` inside a service — acceptable; it triggers signal updates, which zoneless picks up).

## 2. Folder layout (target)

```
frontend-ng/src/
├─ styles/
│   ├─ _tokens.scss        # colors, type scale, spacing, radii (01-design-system)
│   ├─ _reset.scss
│   └─ _global.scss        # body, focus-visible, scrollbars, a11y helpers
├─ app/
│   ├─ core/
│   │   ├─ auth/
│   │   │   ├─ auth-store.ts        # signals: accessToken, refreshToken, user, status
│   │   │   ├─ auth.service.ts      # login/register/refresh/logout/me/reset
│   │   │   ├─ auth.interceptor.ts  # bearer attach + single-flight 401 refresh+retry-once
│   │   │   ├─ auth-guard.ts        # authGuard, inverseAuthGuard
│   │   │   └─ session-storage.ts   # localStorage persistence + restore
│   │   ├─ http/
│   │   │   ├─ api-config.ts        # baseUrl provider (8000), injection token API_BASE_URL
│   │   │   ├─ api-client.ts        # thin typed wrapper: get/post/put/del + ProblemDetails mapping
│   │   │   ├─ problem-details.ts   # parser + ApiError model {code, status, errorsMap, retryAfter}
│   │   │   └─ polling.service.ts   # 2s interval, terminal predicate, 5-min cap
│   │   └─ util/
│   │       ├─ date-time.ts         # yyyy-MM-dd formatting/parsing, ISO instants
│   │       ├─ number-format.ts     # 1,280 / percent / kW/kWh / ratio formatting
│   │       └─ signal-helpers.ts    # toSignal wrappers, computed dictionaries
│   ├─ shared/
│   │   ├─ layout/
│   │   │   ├─ auth-shell/          # split brand panel + form slot
│   │   │   ├─ app-shell/           # header + sidebar + router outlet
│   │   │   └─ page-heading/
│   │   ├─ ui/                      # sc-input, sc-button, sc-card, sc-alert, sc-toggle,
│   │   │                           # sc-chip, sc-table, sc-metric, sc-spinner, sc-empty-state
│   │   └─ charts/                  # sc-line-chart, sc-histogram, sc-box-plot, sc-heatmap, sc-scatter-plot
│   ├─ features/                    # one folder per route destination; lazy loadComponent
│   │   ├─ auth/ login/ signup/ forgot-password/
│   │   ├─ dashboard/
│   │   ├─ datasets/  upload-wizard/ checks-table/ preview-table/ dataset-list/
│   │   │             dataset-detail/ audit-view/
│   │   ├─ models/
│   │   ├─ settings/
│   │   ├─ cleaning/  list/ acknowledge-dialog/ history/
│   │   ├─ predictions/ simulator/ loss-assessment/
│   │   └─ forecast/
│   └─ app.routes.ts
└─ public/
    └─ logo.svg, logo-white.svg, favicon
```

**Feature folder pattern** (identical everywhere):

```
features/<name>/
├─ <name>-page.ts|html|scss       # route component (thin; binds store signals)
├─ <name>-store.ts               # page-local store: signals + effects calling core services
├─ <name>-model.ts               # types + enum-like const maps (camelCase wire types)
```

## 3. Data flow (one direction)

```
component template ──binds──▶ signals (store)
       │                             ▲
       └──(events)──▶ store actions ──┴── calls core services (auth/api) ──HTTP──▶ /api/v2
                                              │
                                    ApiError (ProblemDetails) ──▶ store error signal ──▶ template alert
```

- No component calls HttpClient directly. Every feature store is the only HTTP caller (via `core/http/api-client.ts`).
- Every store exposes: `data` (signal), `status` (signal<'idle'|'loading'|'ready'|'error'>), `error` (signal<ApiError|null>), and action methods.
- Refresh flow: the interceptor owns it. Stores never refresh tokens themselves.
- Polling: the wizard store owns its subscription lifecycle; teardown on destroy.

## 4. ProblemDetails contract (core/http/problem-details.ts)

```ts
export interface ApiError {
  code: string;            // ProblemDetails.title ('not_found', 'invalid_credentials', …)
  status: number;          // HTTP status (429 has no title — key on this)
  detail: string | null;
  fieldErrors: Record<string, string[]>;  // validation errors map
  retryAfterSeconds?: number;             // from Retry-After header
}
```

Parser rules:
- `title` missing → derive from status (400 `bad_request`, 401 `unauthorized`, 403 `forbidden`, 404 `not_found`, 409 `conflict`, 413 `payload_too_large`, 415 `unsupported_media_type`, 429 `rate_limited`, 500+ `server_error`, 0 `network`).
- 429: read `Retry-After` header (seconds or HTTP-date).
- Network failure (status 0) → `{code:'network', status:0}` → the offline alert state.

## 5. Chart architecture (D-09: custom SVG)

Each chart component is a thin presentational component: `@Input` data (exact wire shape), fixed viewBox, token-driven colors, no internal state, OnPush. Rendering via `[innerHTML]`? **No** — build the SVG tree with Angular template bindings (`[attr.d]`, `[attr.x]` …) so it is AoT-safe and testable.

| Component | Input | Notes |
|---|---|---|
| `sc-line-chart` | `points: {x: string, y: number}[]`, optional `p90: number[]`, `yLabel`, `xType: 'date'|'hour'` | soiling trend (avg + p90 band), forecast hourly curve, daily audit trend |
| `sc-histogram` | `bins: {from, to, count}[]`, `feature`, `unit`, `stats` | distribution |
| `sc-box-plot` | `series: {feature, min, q1, median, q3, max, outliers[]}[]` | quartiles (horizontal) |
| `sc-heatmap` | `features: string[]`, `matrix: number[][]` | correlation; diverging green ramp −1..+1 |
| `sc-scatter-plot` | `points: {x, y, panelId, timestamp}[]`, `sampled`, `totalPoints` | cap render to ~2000 DOM nodes (circle elements) |

Scales are hand-rolled (linear + date ordinal); no d3 dependency. Responsive via `viewBox` + `preserveAspectRatio="none"`-free stretch (keep aspect, width 100%).

Accessibility: every chart gets `role="img"` + `aria-label` summarising the data ("Soiling ratio trend, 30 days, average 0.12"); a visually-hidden data table is NOT required for the demo but the aria-label is.

## 6. Testing strategy

| Layer | Tool | What |
|---|---|---|
| Store/service specs | Vitest | login state machine, ProblemDetails parser, token refresh single-flight, polling stop conditions, date/number formatters |
| Chart math | Vitest | scale functions, bin→rect geometry, correlation → color ramp |
| Component specs | Vitest + @testing-library/angular | sc-input error state, sc-button loading, login form maps server errors, upload wizard transitions |
| E2E | not in scope for the frontend repo work (P7-09 out of scope per TODO.md) | — |

Spec files re-enabled selectively: every `core/` and `shared/` file gets a spec; feature pages get a spec only when they carry logic beyond store binding (upload wizard does; most others don't).

## 7. Definition of done (per phase)

1. All phase tasks ticked in the phase file (same commit as the code).
2. `npm run build` (or `ng build`) green, zero template type errors.
3. Specs for new core/shared code green (`ng test` / Vitest run).
4. Screen verified against the Figma state matrix in `05-screen-specs.md` (states reachable with real API responses, not mocks, when the API is up).
5. No new npm dependency without a one-line justification in the plan file + PR body.
6. Responsive spot-check: 1440 / 834 / 390.
7. No `console.log` left behind; comments explain why, in English.
