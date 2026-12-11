# Phase F6 · Model evaluation

**Goal:** the Models screen: workspace evaluation metrics, benchmark table with active/winner flags, active-model selector (GET/PUT), feature importances.
**Depends on:** F3.
**Exit criteria:** metrics render from `GET /workspaces/current/evaluation`; switching the active model persists and re-marks benchmarks; `unknown_model` renders the valid-id list from `detail`; null metrics show the awaiting state.

---

## TODO

- [ ] **F6-01** `features/models/models-store.ts`: parallel `evaluation()` + `models()` loads; `setActiveModel(modelId)` action with its own status; error mapping per 02-screen-flow §3.7.
- [ ] **F6-02** Workspace evaluation card: metric tiles MAE / RMSE / R² / MAPE / samples; dataset sub-line "N rows · from → to"; `metrics === null` → "Awaiting your first processed dataset" empty state.
- [ ] **F6-03** Benchmark table (from evaluation payload): algorithm, name, winner badge (isWinner), **active badge** (isActive), test MAE, test R². Row click → opens the selector preselected (nice-to-have; skip if awkward).
- [ ] **F6-04** Active model selector card: current `activeModelId` + "Configured"/"Awaiting" chip (configured flag); radio list from `GET /models` `algorithms[]` (id, name, isLoaded — unloaded models disabled with "not loaded" hint); Save → `PUT /workspaces/current/model`; on 400 `unknown_model` show detail text under the card.
- [ ] **F6-05** Feature importances card: horizontal bar list (label + importance ×100%), token-colored; reuse bar rendering (no new chart component — a simple div-based bar list).
- [ ] **F6-06** Collapsible "Full benchmark table" from `GET /models` `benchmarks[]`: train/val/test MAE, RMSE, R² columns + notes tooltip + winner row highlight.
- [ ] **F6-07** Models page spec: evaluation render, selector PUT flow, unknown_model error path.

**Phase exit:** screen fully data-driven; no static numbers anywhere (the Figma's hardcoded "train/val" pairs are gone — D-03).
