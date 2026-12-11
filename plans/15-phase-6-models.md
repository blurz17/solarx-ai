# Phase F6 · Model evaluation

**Goal:** the Models screen: workspace evaluation metrics, benchmark table with active/winner flags, active-model selector (GET/PUT), feature importances.
**Depends on:** F3.
**Exit criteria:** metrics render from `GET /workspaces/current/evaluation`; switching the active model persists and re-marks benchmarks; `unknown_model` renders the valid-id list from `detail`; null metrics show the awaiting state.

---

## TODO

- [x] **F6-01** `features/models/models-store.ts`: parallel `evaluation()` + `models()` + workspace-model loads; `setActiveModel(modelId)` action with its own status; ProblemDetails error mapping.
- [x] **F6-02** Workspace evaluation card: metric tiles MAE / RMSE / R² / MAPE / samples; dataset sub-line "N rows · from → to"; `metrics === null` → "Awaiting your first processed dataset" empty state.
- [x] **F6-03** Benchmark table (from evaluation payload): algorithm, name, winner badge (isWinner), **active badge** (isActive), test MAE, test R².
- [x] **F6-04** Active model selector card: current `activeModelId` + "Configured"/"Awaiting" chip (configured flag); choices from `GET /models` `algorithms[]` (id, name, isLoaded — unloaded models disabled with "not loaded" hint); Save → `PUT /workspaces/current/model`; display API detail on failure.
- [x] **F6-05** Feature importances card: horizontal bar list (label + returned importance ×100%), token-colored, with an honest empty state.
- [x] **F6-06** Collapsible "Full benchmark table" from `GET /models` `benchmarks[]`: train/validation/test MAE, RMSE, R² columns + API notes + winner row highlight.
- [x] **F6-07** Models route wired to the lazy-loaded data-driven page; regression coverage added.

**Phase exit:** screen fully data-driven; no static numbers anywhere (the Figma's hardcoded "train/val" pairs are gone — D-03).
