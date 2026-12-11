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
- [ ] **F10-06** Keyboard navigation and focus management: shell skip links and dataset/cleaning confirmation dialogs are implemented with keyboard focus management and tests. **PARTIAL** — responsive drawer trapping/return-focus behavior is implemented but lacks focused tests, and background inertness for dialogs needs completion.
- [x] **F10-07** Focus states: shared `:focus-visible` 2px green ring, 2px offset; auth/custom controls retain visible replacements.
- [x] **F10-08** Contrast audit: contrast measured and token changes recorded in `01-design-system.md`; text pairs in use meet 4.5:1 after revision. Chart series colors are graphical, not text.
- [ ] **F10-09** ARIA and semantics: charts expose image summaries; alerts use alert/status semantics; audited tables carry captions and column scope; band/severity labels contain text; login validation fields expose linked errors and invalid state. **PARTIAL** — rendered errors on signup, forgot-password, settings, and engine forms still need complete stable-ID `aria-describedby` associations and appropriate invalid state coverage.
- [ ] **F10-10** Screen-reader smoke test (NVDA or Windows Narrator): **DEFERRED** — no real assistive technology session was available in this environment; not represented by automated tests.
- [ ] **F10-11** Touch targets: shared sizing guidance applied globally; custom navigation, filters and compact controls still need a real rendered-size audit before sign-off. **DEFERRED** for remaining UI exceptions.

**Phase exit:** F10 is not complete. F10-06 drawer/background dialog handling, F10-09 feature-form error associations, and F10-11 exact rendered touch-target verification need further work. F10-10 is deferred pending a real Narrator/NVDA smoke test; the overall phase remains unticked.
