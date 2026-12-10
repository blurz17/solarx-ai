# SolarX — build plan (docs index)

This folder is the plan for taking SolarX from *stateless ML demo* to *the product in the Figma design*.
It is written to be executed by AI agents, one phase at a time, so it is split into small files on purpose.
Do not merge them into one big document: each phase file is meant to be loaded alone in a fresh agent context.

## Read in this order

| # | File | What it is | Load it when |
|---|------|------------|--------------|
| 1 | `00-gap-analysis.md` | What the repo does today vs. what the Figma design needs. Includes the open decisions that block work. | First, once. Also whenever scope is questioned. |
| 2 | `AGENTS.md` | The rules an agent must follow in this repo (architecture, contracts, tests, style). | Every session, before writing code. |
| 3 | `TODO.md` | The master checklist. Stable task IDs (`P3-04`). One line per task. | Every session, to pick the next task. |
| 4 | `01-phase-0-contract-lock.md` | Freeze the API contract + decisions. | Start here. |
| 5 | `02-phase-1-identity.md` | Accounts, sessions, password change (DB check), anonymous password reset (demo-only, flagged). | After phase 0. |
| 6 | `03-phase-2-persistence.md` | EF Core, schema, workspaces/plants/inverters/panels, audit + prediction history. | Parallel with phase 1. |
| 7 | `04-phase-3-dataset-pipeline.md` | Async upload → validate → process → predictions, with the check report the UI shows. | After phase 2. |
| 8 | `05-phase-4-dashboard-analytics.md` | The dashboard KPIs and charts (soiling level, soiling vs environment). | After phase 3. |
| 9 | `06-phase-5-cleaning-recommendations.md` | Cleaning recommendation engine + ranked endpoint + acknowledge. | After phase 4. |
| 10 | `07-phase-6-models-and-settings.md` | Model evaluation screen data + profile settings. | After phase 2, parallel with 4-5. |
| 11 | `08-phase-7-frontend-and-hardening.md` | API contract support for the Angular client, hardening, deploy, docs sync. | Last. |

API handover material (this is what you give the Angular developer):

| File | Use |
|------|-----|
| `api/frontend-endpoints.md` | Screen-by-screen endpoint guide: what to call, what comes back, which UI state maps to which response. |
| `api/openapi.yaml` | OpenAPI 3.1 spec. Import this into Apidog. Implemented endpoints are real; planned ones are marked `x-solarx-status: planned`. |
| `api/errors.md` | Every `Error.Code` → HTTP status, the framework-generated 400/413/415/500/503 responses, and the codes later phases add. |
| `api/apidog.md` | How to import, set environments, mock, and keep Apidog in sync. |

**Scope was trimmed on 10 Dec 2026** by the user's decisions: notebooks frozen (soiling is derived, no retraining), no mail system or any external integration, no OTP/2FA, no notification system, no prototype preview links. Password reset survives as a single anonymous endpoint — the user's explicit call, demo-only and flagged for revisit before real users (`02-phase-1-identity.md`). `00-gap-analysis.md` §0.1 lists exactly what that removed and what it saved. `TODO.md` lists the cancelled task IDs so nobody rebuilds them.

## How to drive this with an agent

1. Give the agent `AGENTS.md` + `TODO.md` + exactly one phase file.
2. Ask for one task ID at a time (`P3-04`) or one coherent slice, not a whole phase, if the phase is large.
3. Require the agent to update `TODO.md` (tick the box, add a one-line note) in the same commit as the code.
4. Reject a PR that adds an endpoint not present in `api/openapi.yaml`.
5. After a phase ships, run the phase's acceptance list from its file, then update `x-solarx-status` in `openapi.yaml` from `planned` to `implemented`.
6. Branch, commit and PR conventions live in `CONTRIBUTING.md`; the PR body uses `.github/pull_request_template.md`.

## Ground rules (short version)

- The existing `/api/v2` endpoints are consumed by the reference React app and will be consumed by the Angular client. Do not change their shapes; add new endpoints instead. A breaking change means `/api/v3`.
- Domain rules stay in C#. Python stays inference-only.
- Every new endpoint gets: FluentValidation rules, a ProblemDetails error path, a golden response fixture, and an entry in `openapi.yaml`.
