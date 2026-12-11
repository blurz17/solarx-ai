# AGENTS.md — working rules for this repository

Read `docs/00-gap-analysis.md` once for context, then `docs/TODO.md` for the task you are picking up.
This file is the contract for how code gets written here. It is not a tutorial.

## 1. What this repo is

ASP.NET Core 10 Clean Architecture API + a Python inference service. The product frontend is Angular 22 and lives in this repo under `frontend-ng/` (D6, revised 11 Dec 2026), planned and tracked in `plans/`; the React app in `frontend/` is the legacy reference implementation of screens and flows and receives no new work.

```
frontend-ng/              Angular 22 app (product frontend): standalone, signals, zoneless, SCSS, prefix sc. Plans in plans/, tasks tracked as Phase F in docs/TODO.md.
frontend/                 React 18 + Vite reference app only; no new work, no auth today
src/SolarX.Api/           controllers, v2 contracts (records), middleware, Program.cs
src/SolarX.Application/   handlers, validators, ports (abstractions), use-case logic
src/SolarX.Domain/        pure business rules: loss policy, audit health policy, weather features, forecast
src/SolarX.Infrastructure/ AI client (HTTP), CSV reader, Open-Meteo client, clock
ai-service/               FastAPI + joblib models. Inference only. No public routes.
tests/                    Domain, Application, Api.IntegrationTests, golden fixtures, parity harness
docs/                     this plan
plans/                    frontend implementation plan (00-README + phases F1–F11)
```

Ports: API 8000, Python 8001, Angular dev 4200. Vite 5173 is only for the reference React app. SDK is pinned in `global.json` (10.0.403).

## 2. Layer rules (do not break these)

| Layer | May reference | Must never contain |
|---|---|---|
| `SolarX.Domain` | nothing but BCL | HTTP, EF Core, JSON, DI |
| `SolarX.Application` | Domain | EF Core `DbContext` types, `ControllerBase`, `IFormFile`, `HttpContext` |
| `SolarX.Infrastructure` | Domain, Application | controllers, API contracts |
| `SolarX.Api` | Application, Domain | business rules, SQL |

- Handlers return `Result<T>` / `Error` (`src/SolarX.Application/Common`). Controllers translate to HTTP with `FromError(...)`. Never throw for expected failures.
- Domain rules (thresholds, status codes, recommendations) live in `SolarX.Domain`. If you are typing a magic number in a controller, you are in the wrong layer.
- New API shapes go in `src/SolarX.Api/Contracts/*.cs` as `sealed record`s, mapped in `ContractMappings.cs`. Do not expose domain or EF entities on the wire.

## 3. Adding an endpoint — the exact sequence

1. Add or extend a contract record in `src/SolarX.Api/Contracts/`.
2. Add the query/command + handler in the matching `SolarX.Application/<Area>/` folder. Keep it one public `HandleAsync`.
3. Add FluentValidation rules in `SolarX.Application/Validators/`. Mirror the numeric ranges already used for weather (see `WeatherFeaturesValidator`).
4. Add the controller action under `api/v2/...`. Always `[ProducesResponseType]` for the success shape.
5. Add regression coverage: a golden fixture in `tests/golden/requests/` + `responses/` for deterministic ML/audit responses, or PostgreSQL-backed integration tests plus the OpenAPI contract for endpoints that mint tokens or ids (auth). Never put a generated token or id in a golden fixture.
6. Add the path to `docs/api/openapi.yaml` with `x-solarx-status: implemented`.
7. Tick the task in `docs/TODO.md`.

## 4. Wire format (frozen)

- Base path `/api/v2`. JSON is camelCase (`JsonNamingPolicy.CamelCase` is configured in `Program.cs`). C# records stay PascalCase.
- Errors are RFC 7807 `ProblemDetails`. Validation failures use `ValidationProblem` with a `errors` map of `field -> [messages]`. `Error.Code` maps to status in `ApiControllerBase.FromError`: `not_found` 404, `bad_request`/`validation_failed` 400, `upstream_unavailable` 503, else 500. `docs/api/errors.md` is the complete table, including framework-generated responses and the codes later phases add; update it whenever the switch changes.
- Enum-like values travel as **uppercase** string codes (`HEALTHY`, `WARNING`, `CRITICAL`, `CRITICAL_OUTAGE`, `CRITICAL_UNDERPERFORMANCE`, `STANDBY` — see `LossStatus.ToCode()` / `InverterStatus.ToCode()`), plus a human label field (`statusLabel`). Do not send `int` enums. If P0-01 decides to move to lowercase, do it in v3, not by half-migrating v2.
- Dates: `yyyy-MM-dd` for calendar days, ISO-8601 with offset for instants. Times are interpreted in the plant timezone (see `SolarX.Infrastructure/Time`).
- `null` vs omitted: omit optional fields you do not have; do not send `0` as a stand-in for "unknown".

## 5. Changing an existing endpoint

- `/api/v2/predictions`, `/loss-assessments`, `/audits`, `/audits/demo`, `/forecasts`, `/models`, `/health*` are consumed by the reference React app and will be consumed by the Angular client. Adding an optional request field or a new response field is fine. Renaming, removing, retyping, or changing units is a breaking change → put it in `/api/v3` and keep v2 alive until both clients migrate.
- The golden fixtures in `tests/golden/` are the regression net for deterministic ML and audit responses. Auth and other endpoints that return generated tokens or ids are covered by integration tests and the OpenAPI contract instead. If a fixture changes, say why in the commit message.

## 6. Data and ML rules

- Python service is inference-only. Feature engineering that the model was trained on must stay identical: `IRRADIATION, AMBIENT_TEMPERATURE, MODULE_TEMPERATURE, TEMP_DIFF, relative_humidity_2m, cloud_cover, wind_speed_10m, HOUR_SIN, HOUR_COS` (see `ModelFeatureNames.All`).
- Model ids are fixed: `gradient-boosting`, `xgboost`, `random-forest`, `linear-regression`. Default is gradient boosting. Never invent a new id without retraining and updating `ModelCatalog`.
- Any derived metric (soiling ratio, cleaning priority) must be documented with its formula in code comments and in the phase file. If it is a proxy, say it is a proxy.
- **The notebooks and `ai-service` are frozen** (user decision, 10 Dec 2026): do not retrain, do not change the Python contract, do not invent features the models were not trained on. Every derived metric is computed in C# from stored data.
- Bundled demo data is `data/processed/test.csv`. Do not overwrite it; tests and `GET /audits/demo` depend on it.

## 7. Testing bar

- Domain rule change → unit test in `tests/SolarX.Domain.Tests`.
- New handler → test in `tests/SolarX.Application.Tests` (happy path + one failure).
- New endpoint → `tests/SolarX.Api.IntegrationTests` with `WebApplicationFactory`, asserting status + shape.
- Parity: if you touch the Python contract, run `tests/parity/parity.py`.
- `dotnet test` must be green before you report done. Do not disable or skip a failing test to go green.
- Golden execution: with the Python service and API running, `python tests/golden/verify.py` must pass. CI runs it on every push and PR.
- If you change a golden fixture (`tests/golden/responses`, `requests`, `fixtures` or `manifest.json`), the commit body needs a line starting with `contract-change:` and explaining why the baseline moved. `scripts/check-golden-changes.ps1` enforces this in CI.

## 8. Style

- C#: file-scoped namespaces, primary constructors for controllers/handlers, `sealed` classes, `IReadOnlyList<T>` on the wire, `async`/`await` with `CancellationToken` threaded through.
- No new NuGet package without a one-line justification in the PR body. EF Core provider choice is already decided in `docs/03-phase-2-persistence.md`.
- Frontend: the product UI is Angular 22 in `frontend-ng/` (D6 revised 11 Dec 2026). Follow `plans/00-README.md` (ground rules) and the phase files for structure: standalone components, signals, OnPush, SCSS design tokens from `plans/01-design-system.md`, task IDs `F<phase>-<nn>` in commits and TODO ticks. The React app in `frontend/` is a read-only reference; if it must be touched for a demo, keep plain inline styles and the existing `colors` theme object. No new npm dependency without a one-line justification in the PR body.
- Comments explain *why*, in English. No commented-out code. No `TODO` without a task ID (`// TODO(P4-02): ...`).

## 9. Secrets and config

- Nothing secret in the repo. Connection strings and JWT signing keys go in `appsettings.Development.json` (gitignored) or user-secrets, and are documented by name in `docs/03-phase-2-persistence.md` / phase 1.
- **There is no outbound email, no external integration and no notification system** (user decision, 10 Dec 2026). Never add an `IEmailSender`, SMTP client, OTP flow, 2FA, or a notifications table/endpoint. Password management is two paths only: `POST /auth/change-password` (current password checked against the database) and `POST /auth/password-reset`, which is **anonymous on purpose**: the user explicitly decided that anyone can reset any password without proving ownership ("خلي اي حد يقدر يغير باسوووره مش محتاجين auth", 10 Dec 2026). Implement it as decided; do not quietly add an approval step, a token or a security question. It is acceptable for a demo only: keep the `// SECURITY-DEBT(D9):` marker on the action, and revisit before any real user or real data depends on an account.
- CORS origins come from `Cors:AllowedOrigins`. The Angular dev origin `http://localhost:4200` must be allowed; `http://localhost:5173` is only for the reference React app. Do not hardcode `*` outside local dev.

## 10. Definition of done for any task

Code + tests green + `openapi.yaml` updated + `TODO.md` ticked + one paragraph in the PR describing behaviour change and any contract change.
If you could not finish, leave the task unticked and write the blocker in `TODO.md` next to the task ID.
