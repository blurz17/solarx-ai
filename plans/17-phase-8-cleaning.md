# Phase F8 · Cleaning recommendations

**Goal:** the contract-driven screen with no Figma design (D-01/D-02): ranked list, summary chips, band filters, acknowledge dialog, history view.
**Depends on:** F3 (shell), F5 (datasets — for the "process a dataset first" empty state context).
**Exit criteria:** the ranked list renders from `GET /recommendations/cleaning`; acknowledge marks a panel and updates the list + summary; history lists past cleanings; empty state before a processed dataset.

---

## TODO

- [ ] **F8-01** `features/cleaning/cleaning-store.ts`: list resource + acknowledge action (optimistic removal, rollback on error) + history resource; band filter + sort signals (priority default).
- [ ] **F8-02** Summary chips row: URGENT / SOON / MONITOR / OK counts + "Recoverable: X kWh" (summary.totalRecoverableKwh); chips double as filters (active = filled).
- [ ] **F8-03** Ranked list: row per recommendation — band chip (token color per band), panelId (mono font), inverterKey, plantName, soiling %, loss %, trend arrow (trend sign), priority bar (0..1 scale of `priority`), reason (truncated, title attr for full), recoverableKwh, acknowledge button. Desktop table → tablet/mobile card list.
- [ ] **F8-04** Acknowledge dialog: "Mark panel as cleaned" — cleanedAt date input (default today, `yyyy-MM-dd`), optional note textarea; confirm → POST acknowledge → row removed + inline "Panel marked as cleaned."; cancel closes.
- [ ] **F8-05** History page `/cleaning/history`: sc-table (panelId, cleanedAt, note, by, soilingRatioBefore); optional panelId query filter.
- [ ] **F8-06** Empty state: "No recommendations yet — process a dataset first." + CTA → /upload.
- [ ] **F8-07** Sorting: dropdown (priority | soiling ratio | recoverable kWh), client-side re-order (data already ranked by priority server-side).
- [ ] **F8-08** Cleaning page spec: list render from fixture, filter by band, acknowledge flow (POST asserted + optimistic removal), empty state.

**Phase exit:** full CRUD-shaped flow works against a processed demo dataset.
