# Contributing

Read `docs/AGENTS.md` first — it is the rulebook for layers, contracts and tests.
`docs/TODO.md` is the task list; the phase files in `docs/` explain each task.

## Branches

Never push to `main`. Branch from the integration branch, rebase before opening the PR,
and do not merge the base branch into your branch.

| Pattern | Use | Example |
|---|---|---|
| `phase-<N>/<task-id>-<slug>` | Build work. One task per branch. | `phase-2/p2-05-persist-audits` |
| `plan/docs` | Phase-0 decisions, contract and CI work. | the branch that shipped P0-01…P0-06 |
| `hotfix/<slug>` | Urgent fix; put the task ID in the PR when one exists. | `hotfix/health-503-title` |

Lowercase, hyphens, no spaces. Keep the task ID in the branch name so the PR
can be matched to `TODO.md` without guessing.

One task per branch and PR. If two tasks truly cannot land independently, say
why in the PR and tick both in the same commit; otherwise split the PR.

## Commits

```
<type>(<scope>): <summary> [P<phase>-<task>]
```

- Types: `feat`, `fix`, `test`, `ci`, `docs`, `chore`, `refactor`.
- Put the task ID in the summary, e.g. `feat(auth): login endpoint [P1-04]`.
- Explain **why** in the body, not what the diff already says.
- Tick the task in `docs/TODO.md` in the same commit as the work.
- If a commit changes a golden fixture (`tests/golden/responses`, `requests`,
  `fixtures` or `manifest.json`), its body needs a line starting with
  `contract-change:` explaining why the baseline moved. CI rejects it otherwise.
- No secrets, connection strings or tokens in the diff. No commented-out code.
  A `TODO` needs a task ID: `// TODO(P4-02): ...`.

## Database and tests

Every test runs against a real PostgreSQL 16. There is no SQLite or in-memory
provider, locally or in CI.

- **Locally** the integration tests start a `postgres:16` Testcontainers
  container, so Docker Desktop must be running.
- **Without Docker** (or to reuse a local server) set
  `SOLARX_TEST_POSTGRES` to an admin connection string on a running PostgreSQL 16,
  for example
  `Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=<your-password>`.
  The password is whatever the local server was initialized with; there is no
  hardcoded default in the repo. The helper creates and drops one uniquely named
  database per test class.
- **CI** supplies a `postgres:16` service and the same `SOLARX_TEST_POSTGRES`
  variable, so the tests never start a container there.

Apply migrations to a development database with the pinned local tool:

```powershell
dotnet tool restore
$env:ConnectionStrings__SolarX = 'Host=127.0.0.1;Port=5432;Database=solarx;Username=postgres;Password=<your-password>'
dotnet ef database update --project src/SolarX.Infrastructure --startup-project src/SolarX.Infrastructure
```

Create a new migration after changing a model:

```powershell
dotnet ef migrations add <Name> --project src/SolarX.Infrastructure --startup-project src/SolarX.Infrastructure --output-dir Persistence/Migrations
```

Migrations live in `src/SolarX.Infrastructure/Persistence/Migrations` and are
applied explicitly. Nothing calls `EnsureCreated()`, and the API does not
auto-migrate on startup.

## Before you push

Run the same checks CI runs:

```powershell
dotnet restore SolarX.slnx
dotnet build SolarX.slnx --configuration Release
dotnet test SolarX.slnx --configuration Release

npx --yes @redocly/cli@2.89.0 lint docs/api/openapi.yaml --config docs/api/redocly.yaml
pwsh scripts/check-openapi-coverage.ps1
pwsh scripts/check-golden-changes.ps1
```

The golden execution check needs both services running (Python 8001, API 8000):

```powershell
python tests/golden/verify.py --base http://127.0.0.1:8000
```

It must report `OK: 9 golden checks matched`. On Linux/macOS use `pwsh` for the
PowerShell scripts; CI does the same.

## Pull requests

Use `.github/pull_request_template.md`. A PR is not ready until:

- the task is ticked in `docs/TODO.md`;
- every new or changed endpoint is in `docs/api/openapi.yaml` with
  `x-solarx-status: implemented` (or `planned` and its phase);
- the golden execution suite and `dotnet test` are green;
- the contract-change question is answered, with the `contract-change:` line
  present when it is "yes";
- it contains no React or Angular UI work (the Angular client lives in another
  repository; the React app here is reference only);
- it adds no mail, OTP/2FA, notification or other external integration
  (`docs/00-gap-analysis.md` §0).
