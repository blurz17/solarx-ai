# Phase F5 · Upload dataset — the wizard

**Goal:** the 10-state upload → validate → process → audit pipeline from the Figma, wired to the real dataset endpoints with 2-second polling.
**Depends on:** F3 (shell), F2 (interceptor for bearer).
**Exit criteria:** uploading the bundled `data/processed/test.csv` walks to a processed dataset and renders its audit; every error state (413/415/400/network/503/invalid-checks) is reproducible; polling stops on terminal status and on navigate-away.

---

## TODO

- [x] **F5-01** `core/http/polling.service.ts`: `poll(url, {interval:2000, isTerminal, capMs:300000})` → signal of latest responses; auto-cancels on destroy; manual cancel. Spec: stops on terminal, stops on cancel, cap → "slow" signal.
- [x] **F5-02** `features/datasets/upload-wizard-store.ts`: state machine `choose → selected → uploading → validating → validated|invalid → processing → processed|failed` + terminal error overlays (413/415/503/network). Persists nothing; the dataset id lives in the URL after 202 (`/datasets/:id`).
- [x] **F5-03** `features/datasets/datasets.service.ts`: typed methods for the full dataset endpoint set (upload multipart, list, detail, preview, process, reprocess, delete, audit). Spec: multipart body + query params asserted.
- [x] **F5-04** Step 1 — Upload card: dropzone (drag-over styling), "Browse files" (hidden file input), selected state (name, size, remove), 20MB + .csv client pre-checks with the design's error copy, upload with indeterminate progress. "Cancel" aborts via `AbortController`-style takeUntil.
- [x] **F5-05** Step 2 — Validate card: progress bar (`progress` × 100%), "Validating…", checks table (`sc-table`: code, severity chip, message, fixHint, affectedRows) — severity colors: error `--sc-green-900`, warning `--sc-green-500`, defaulted `--sc-green-300`; preview panel: "The first five rows" + `GET /preview?rows=20` rendered via sc-table.
- [x] **F5-06** Step 3 — Process card: "Process dataset" → POST process → poll → redirect `/datasets/:id/audit` on `processed`; `failed` → errorMessage alert + "Try again" (reprocess).
- [ ] **F5-07** Upload error states: 413 "File is larger than 20 MB."; 415 "Only .csv files are supported."; network "Upload failed. Please try again."; 503 "The server is unavailable. Please try again later."; 400 field errors. (The design's 10 frames map onto these + the machine states.)
- [ ] **F5-08** `/datasets/:id` detail page: status chip, counts, checks, preview, actions (process/reprocess if validated, delete with confirm). Serves deep-links from the list.
- [ ] **F5-09** `/datasets` list page: sc-table (filename, status chip, created, processed, actions), empty state + CTA, delete flow, reprocess flow.
- [ ] **F5-10** `/datasets/:id/audit` page — AuditResponse renderer: summary metric row (activeReadings, inverterCount, avg actual/expected/loss, fleet PR, healthy/warning/critical), algorithm select (re-query), plant filter (debounced 300ms), virtualized inverter table (status chip + statusLabel), daily trend `sc-line-chart` (actual vs expected). 409 `dataset_not_processed` → empty state + "Process this dataset first" CTA.
- [ ] **F5-11** Wizard page spec: machine transitions (fixture-driven), 415/413 error copy, poll-stop on terminal.
- [ ] **F5-12** Virtual table helper: `shared/ui/virtual-table/` — simple windowed rendering for the inverter table (44 rows today, but the pattern generalizes; reuse in cleaning if needed).

**Phase exit:** manual run with `data/processed/test.csv` → dashboard analytics populate (ties F4+F5 together: the demo story works).
