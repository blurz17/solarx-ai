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
- [x] **F10-06** Keyboard navigation and focus management: shell skip links, responsive drawer containment/close/restore, and dataset/cleaning dialog focus behavior are covered by focused automated tests. Background content is inert while dialogs are open, and dataset deletion keeps its confirmation open until success. **ACCEPTED WITH USER WAIVER** — the complete manual keyboard-only auth, upload, and table walkthrough was not performed and is not claimed as passed.
- [x] **F10-07** Focus states: shared `:focus-visible` 2px green ring, 2px offset; auth/custom controls retain visible replacements.
- [x] **F10-08** Contrast audit: contrast measured and token changes recorded in `01-design-system.md`; text pairs in use meet 4.5:1 after revision. Chart series colors are graphical, not text.
- [x] **F10-09** ARIA and semantics: charts expose image summaries; alerts use alert/status semantics; audited tables carry captions and column scope; band/severity labels contain text; auth fields now expose label associations and validation errors on signup, forgot-password, settings, simulator, loss-assessment, and forecast use stable descriptions/invalid states where errors are rendered. **ACCEPTED WITH USER WAIVER** — Lighthouse covered login and signup only; a per-screen axe review and complete end-to-end rendered-form association audit were not performed and are not claimed as passed.
- [x] **F10-10** Screen-reader smoke test: **WAIVED by user decision (2026-12-11)**. No Narrator/NVDA smoke test was performed; this is not a pass and does not establish compatibility with screen readers or assistive technology.
- [x] **F10-11** Touch targets: shared 44px sizing and 24px checkbox/radio sizing rules were applied, with compact custom controls increased where identified. At the connected browser's actual 1068×730 CSS viewport, signup visible inputs measured 420×44px, visibility buttons 47×44px, checkbox 24×24px, primary action 420×48px, footer link 38×44px. **ACCEPTED WITH USER WAIVER** — comprehensive rendered sizing across screens and responsive viewports was not performed and is not claimed as passed.

**Verification record (2026-12-11):** final reported `npm test` passed (38 files / 180 tests), `npm run build` passed with a component-style budget warning in `cleaning-page.ts` (4.24 kB vs 4.00 kB), `npm run lint` passed, and `git diff --check` passed. Focused tests cover shell drawer and dialog behavior. In-app browser tooling was available, but its actual viewport was 1068×730 CSS pixels; it could not be resized using supported controls, so no 390/834/1440 matrix or comprehensive touch-target matrix is claimed. Signup controls were measured at this single viewport as recorded above. Lighthouse login scored accessibility 100, best practices 100, SEO 80 (missing meta description); signup scored accessibility 94 before form label fixes (label failure), best practices 100, SEO 80. The browser has Lighthouse, not an axe-core audit tool. No per-screen axe review, manual auth/upload/table keyboard walkthrough, or screen-reader check was performed. The user explicitly waived those remaining manual/browser/screen-reader checks; waivers are acceptance decisions, not evidence that the checks passed.

**Phase exit:** F10 is accepted with explicit user waivers for the unperformed 1440/834/390 responsive matrix, per-screen axe review, complete manual keyboard walkthrough, comprehensive rendered touch-target verification, and screen-reader smoke test. These checks were not performed and are not represented as passed; in particular, the screen-reader waiver does not establish assistive-technology compatibility. Implementation, automated checks, and limited browser observations are documented above.
