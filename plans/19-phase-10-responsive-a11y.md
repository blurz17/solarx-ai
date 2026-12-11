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
- [ ] **F10-06** Keyboard navigation and focus management: shell skip links and dataset/cleaning confirmation dialogs include focus management. Background content is inert while the cleaning and dataset confirmation dialogs are open, and dataset deletion keeps the confirmation open until success. **PARTIAL** — focused shell drawer/dialog keyboard and restoration tests plus a complete keyboard-only walkthrough remain outstanding.
- [x] **F10-07** Focus states: shared `:focus-visible` 2px green ring, 2px offset; auth/custom controls retain visible replacements.
- [x] **F10-08** Contrast audit: contrast measured and token changes recorded in `01-design-system.md`; text pairs in use meet 4.5:1 after revision. Chart series colors are graphical, not text.
- [ ] **F10-09** ARIA and semantics: charts expose image summaries; alerts use alert/status semantics; audited tables carry captions and column scope; band/severity labels contain text; rendered signup, forgot-password, settings, simulator, loss-assessment, and forecast validation errors now have stable associations and invalid states. **PARTIAL** — a per-screen axe review and complete rendered-form association audit remain outstanding. Lighthouse accessibility scored 100 on the login route only; this does not establish a per-screen axe pass.
- [ ] **F10-10** Screen-reader smoke test (NVDA or Windows Narrator): **DEFERRED** — no real assistive technology session was available in this environment; not represented by automated tests.
- [ ] **F10-11** Touch targets: shared 44px sizing and 24px checkbox/radio sizing rules were applied, with compact custom controls increased where identified. **PARTIAL** — rendered dimensions have not been verified across the responsive screen matrix; login controls inspected in the available desktop browser include 44px-high text actions and a 24px checkbox, but the browser viewport was not actually resized to emulate 390/834.

**Verification record (2026-12-11):** `npm test` passed (37 files / 178 tests), `npm run build` passed with an existing component-style budget warning in `cleaning-page.ts` (4.24 kB vs 4.00 kB), `npm run lint` passed, and `git diff --check` passed (Git emitted only LF-to-CRLF working-copy warnings). In-app browser inspection covered the login route; Lighthouse reported accessibility 100, best practices 100, SEO 80 (missing meta description). No axe extension findings, 390/834/1440 viewport matrix, or real screen-reader smoke test were captured. Attempted viewport changes used a read-only `innerWidth` override and are not valid responsive emulation evidence.

**Phase exit:** F10 is not complete. The responsive matrix and per-screen axe review are outstanding; F10-06 keyboard walkthrough/focused tests and F10-11 rendered touch-target verification remain incomplete. F10-10 remains unticked pending a real Narrator/NVDA smoke test; the overall phase remains unticked.
