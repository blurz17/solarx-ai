# Phase 0 — Contract lock and decisions

**Goal:** make the API contract the source of truth and record the settled decisions in `00-gap-analysis.md` §0, so later phases do not re-litigate them.
**Duration:** hours, not days. **Blocks:** everything.

## Tasks

| ID | Task |
|---|---|
| P0-01 | Record the answers to D2, D3, D5 and D6 in `00-gap-analysis.md` §0 and remove the open-questions table. D1, D2b, D4, D7, D8 and D9 were already settled; an agent must not invent or reopen any of them. |
| P0-02 | `docs/api/openapi.yaml` is the contract of record. Add a lint step to CI (Redocly CLI or `speccy`) and fail on invalid YAML or duplicate operationIds. |
| P0-03 | CI: `dotnet build` + `dotnet test` + golden-fixture diff. A golden change requires a `contract-change:` line in the commit body. |
| P0-04 | Document the `Error.Code` → HTTP status table from `ApiControllerBase.FromError`, and add the codes used by later phases (`invalid_credentials`, `email_taken`, `token_expired`, `dataset_invalid`, `unsupported_media_type`, `payload_too_large`). |
| P0-05 | Add `scripts/check-openapi-coverage.sh` (or `.ps1`): every route in `SolarX.Api/Controllers` must appear in `openapi.yaml` marked `x-solarx-status: implemented`. Wire it into CI. |
| P0-06 | PR template + branch naming (`phase-2/p2-05-persist-audits`). |

## The convention this phase establishes

Every path in `openapi.yaml` carries an extension:

```yaml
paths:
  /api/v2/predictions:
    post:
      x-solarx-status: implemented   # ships today
  /api/v2/datasets:
    post:
      x-solarx-status: planned       # contracted, not built yet
```

The Angular developer can code against the whole spec on day one, and the mock server answers the `planned` paths. A phase is only "done" when its paths flip to `implemented`.

## Acceptance

- CI fails on: broken YAML, a controller route missing from the spec, a golden mismatch without the marker line.
- `00-gap-analysis.md` §0 has no `Choose one` left unanswered.
- The Angular developer has been given the spec URL and the Apidog project (see `api/apidog.md`).

## Out of scope

Any code change beyond CI and docs. Do not start phase 1 in this phase.
