## What changed

<!-- One paragraph. The behaviour before and after, not a file list. -->

## Phase and task

- Phase:
- Task ID(s):
- `docs/TODO.md` ticked in the same commit: yes / no

## Contract change

- [ ] No — v2 shapes, units, statuses and golden fixtures are unchanged.
- [ ] Yes — describe it, and confirm the commit body has a line starting with
      `contract-change:`.

If yes:

- Is it backwards compatible for the Angular client? yes / no
- `docs/api/openapi.yaml` updated: yes / no
- Golden fixtures refreshed in this PR: yes / no

## Test evidence

<!-- Paste the commands and the result line, not screenshots of green text. -->

- [ ] `dotnet build SolarX.slnx --configuration Release`
- [ ] `dotnet test SolarX.slnx --configuration Release` — passed: __
- [ ] Redocly lint on `docs/api/openapi.yaml` — valid
- [ ] `scripts/check-openapi-coverage.ps1` — every controller route documented
- [ ] `python tests/golden/verify.py` — `OK: 9 golden checks matched`
- [ ] `scripts/check-golden-changes.ps1` (when fixtures changed)

## Checklist

- [ ] One task per commit (or the PR explains why two were inseparable).
- [ ] No `/api/v2` field renamed, removed, retyped or had its units changed.
- [ ] No secrets, connection strings or tokens in the diff.
- [ ] No React or Angular UI work in this repository.
- [ ] No mail, OTP/2FA, notification or external integration added.
- [ ] Docs updated where the behaviour changed (README, phase file, API guide).
