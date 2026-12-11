# Phase F8 · Cleaning recommendations

**Goal:** the contract-driven screen with no Figma design (D-01/D-02): ranked list, summary chips, band filters, acknowledge dialog, history view.
**Depends on:** F3 (shell), F5 (datasets — for the "process a dataset first" empty state context).
**Exit criteria:** the ranked list renders from `GET /recommendations/cleaning`; acknowledge marks a panel and updates the list + summary; history lists past cleanings; empty state before a processed dataset.

---

## TODO

- [x] **F8-01** Typed cleaning service and signal store for recommendations, history, filters, stable sorting, loading/saving and API errors; list requests default to limit=200, API summaries are retained, and acknowledge rollback is followed by an authoritative refresh on success.
- [x] **F8-02** Accessible summary chips show server URGENT / SOON / MONITOR / OK counts and total recoverable kWh; All clears the band filter. Bands use only the green token ramp and explicit labels.
- [x] **F8-03** Responsive ranked recommendation table/cards render the contract fields; trend direction is described by sign, reasons remain fully available, and priority is visualized on the server's 0–100 scale.
- [x] **F8-04** Accessible acknowledge dialog defaults to today's `yyyy-MM-dd`, accepts an optional note, blocks duplicate submits, preserves form/error on failure, and announces success after refresh.
- [x] **F8-05** `/cleaning/history` renders the typed history response with nullable values and an opaque string panel ID filter, plus loading, empty, retry and API error states.
- [x] **F8-06** Successful empty recommendations show honest API-grounded copy and an upload CTA; no dataset-processing status is inferred.
- [x] **F8-07** Labelled priority, soiling ratio and recoverable kWh sort control orders descending with stable tie ordering.
- [x] **F8-08** Cleaning routes are lazy-loaded, navigation and cross-links are wired, and focused deterministic tests cover endpoint queries, UI states, filtering, sorting, acknowledge rollback/refresh and nullable history fields.

**Phase exit:** full CRUD-shaped flow works against a processed demo dataset.
