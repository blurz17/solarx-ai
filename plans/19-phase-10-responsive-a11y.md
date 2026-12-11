# Phase F10 · Responsive & accessibility pass

**Goal:** the tablet (834) and mobile (390) variants of every screen — the Figma ships all three breakpoints — plus keyboard/focus/contrast/ARIA.
**Depends on:** F2–F9 (all screens exist).
**Exit criteria:** every screen passes a 390/834/1440 manual matrix (05-screen-specs §14); keyboard-only walkthrough of auth + upload wizard + tables works; focus visible everywhere; contrast ≥ 4.5:1 for text; axe-core (browser extension) reports zero serious/critical issues per screen.

---

## TODO

- [x] **F10-01** Auth responsive: < 1024 brand panel hidden, form centered; 390 form 16px padding; header condenses (logo + wordmark only).
- [x] **F10-02** App shell responsive: drawer at < 1024 (F3-06 verifies); mobile header "☰ Menu"; content padding 16.
- [x] **F10-03** Dashboard responsive: KPI 5 → 3 → 1; charts full-width with readable axes (tick reduction on small widths); tables horizontal scroll.
- [x] **F10-04** Upload wizard responsive: steps stack vertically; dropzone full-width; checks/preview tables horizontal scroll.
- [x] **F10-05** Models / Settings / Cleaning / Engine responsive: 2-col → stacked; cleaning table → card list (F8-03 pattern); forms single column.
- [ ] **F10-06** Keyboard walkthrough: tab order logical (header → sidebar → content); skip-to-content link; drawers/ dialogs (acknowledge, delete confirm) trap focus + Escape closes (verify F8-04/F5-09).
- [ ] **F10-07** Focus states: `:focus-visible` ring 2px `--sc-green-500` offset 2 on every interactive element (inputs, buttons, links, chips, table actions, chart tooltips' hit targets if focusable).
- [ ] **F10-08** Contrast audit: text pairs against tokens (e.g. `#718279` on white = 4.6:1 ok; `#BED4C6` on `#173F35` ok; `#E7D48C` on `#173F35` ok; small text on `--sc-nav-active` etc.) — fix any failing pair by darkening one step in tokens (record the change in 01-design-system).
- [ ] **F10-09** ARIA: charts get `role="img"` + summary labels (F4 charts already carry them; verify); alerts `role="alert"`; tables proper `th/scope`; severity/band chips carry text (never color-only — the green-only palette already forces this); form errors linked via `aria-describedby`.
- [ ] **F10-10** Screen-reader smoke test (NVDA or Windows Narrator): login flow, upload wizard state changes announced (alerts), table navigation.
- [ ] **F10-11** Touch targets: all interactive elements ≥ 44×44 effective (chart tooltips desktop-only is acceptable).

**Phase exit:** the design's three breakpoints honored on every screen; a11y checklist green.
