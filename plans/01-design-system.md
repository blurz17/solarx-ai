# 01 · Design System — extracted from Figma "Solar"

Source: Figma file `QiVVBL6YOpT3yZalMJmh8c`, node trees pulled via the REST API (2026-12-11). The file has **no published color/typography styles** — these tokens were extracted directly from the frame fills and text styles, so treat them as the single source of truth for implementation.

Where the Figma file was internally inconsistent, the resolution is noted.

---

## 1. Color tokens

A green-only system. **There is no red anywhere in the file** — error states use the brand green. Do not introduce red/orange for errors; the design deliberately expresses error through the input border + helper text.

```scss
// frontend-ng/src/styles/_tokens.scss
:root {
  // Brand greens
  --sc-green-900: #173F35;   // brand story bg, primary buttons, headings, field labels
  --sc-green-700: #2B5D4C;   // solar-cell dark variant
   --sc-green-500: #2B5D4C;   // links, focus & error borders, "Show" toggle text, accents (darkened for 4.5:1 on white)
  --sc-green-300: #6F9A83;   // secondary strokes/dividers (most-used color in the file)
  --sc-mint:      #BED4C6;   // body text on dark backgrounds
  --sc-gold:      #E7D48C;   // eyebrow labels on dark bg, logo rising-sun

  // Neutrals
  --sc-text-primary:   #173F35;
   --sc-text-secondary: #5C6E64;  // tagline, placeholders, helper text (darkened for 4.5:1 on app/surface/active-nav backgrounds)
  --sc-bg-app:         #F3F6F4;  // app canvas (dashboard etc.)
  --sc-bg-surface:     #FFFFFF;  // cards, header, sidebar, inputs
  --sc-input-border:   #DFE7E1;  // default input/card border
  --sc-nav-active:     #DDEFE4;  // active sidebar item bg

  // Status bands (Cleaning screen; derived from the green ramp — no Figma source)
  --sc-band-urgent:  #173F35;
   --sc-band-soon:    #2B5D4C;
   --sc-band-monitor: #5C6E64;
  --sc-band-ok:      #BED4C6;

  // Chart palette (maps to the green ramp + gold accent)
   --sc-chart-1: #2B5D4C;
   --sc-chart-2: #5C6E64;
  --sc-chart-3: #2B5D4C;
  --sc-chart-4: #E7D48C;
  --sc-chart-grid: #DFE7E1;
   --sc-chart-axis: #5C6E64;
}
```

Usage notes:

- `#E7D48C` gold appears only on the dark `#173F35` background (eyebrows, logo sun) and as a chart accent.
- Focus and error share `--sc-green-500` — the Figma "Incorrect credentials" state paints the input stroke `#4D8B70`. Focus ring and error ring are therefore the same color; error is distinguished by helper text below the field, not by color alone.
- `--sc-nav-active: #DDEFE4` comes from the dashboard sidebar's active item ("Nav · Dashboard", bg `#DDEFE4`, radius 8).
- F10-08 contrast audit (sRGB relative luminance, WCAG 2.x): changed green-500 to `#2B5D4C` and secondary/chart-axis text to `#5C6E64`. Ratios: green-500 `#2B5D4C` on white 7.57:1, app canvas 6.96:1, active nav 6.33:1; secondary `#5C6E64` on white 5.43:1, app canvas 4.99:1, active nav 4.53:1. White on green-900 is 11.4:1; white on green-700 is 7.6:1. Gold on green-900 is 7.7:1; mint on green-900 is 7.3:1. Green-300 and mint are decorative fills only, not small foreground text. Dark shell secondary text is not used; it uses mint/white pairs as specified above.

## 2. Typography — Inter, all of it

| Token | Size/weight/line-height | Usage |
|---|---|---|
| `display-lg` | 48 / 600 / 69.6 | Auth brand story hero ("Cleaner panels. Smarter decisions.") |
| `display` | 30 / 600 | Workspace page headings ("Good morning, Mai") — *Figma: 30px, sometimes 32px on auth forms; both = 600* |
| `heading-lg` | 32 / 600 | Auth form titles ("Welcome back") |
| `heading` | 20 / 600 | Card titles ("Profile information", "SolarClean AI" wordmark in header — *18px there; see note*) |
| `heading-sm` | 18 / 600 | Chart card titles ("Histogram of data", "Scatter Plot") |
| `body-lg` | 17 / 400 / 24.65 | Auth brand story paragraph |
| `body` | 14 / 400 / 20.3 | Body text, inputs, placeholders |
| `body-sm` | 12 / 400 | helper text, card descriptions |
| `body-xs` | 11 / 400 / 15.95 | smallest print (tagline, prototype guidance — dropped), metric sublabels |
| `label` | 13 / 500 | Field labels |
| `button` | 14 / 600 | Buttons, links, nav items (nav is 13/500) |
| `eyebrow` | 11–12 / 600, uppercase, letterspacing ~0.05em | "SOLAR INTELLIGENCE, SIMPLIFIED", "MONITOR & MANAGE", "WORKSPACE / SOLAR FARM" |

Notes:

- Inter is the only family. Load via `@fontsource/inter` or a `<link>` to Google Fonts (pick one; self-hosting via fontsource is preferred for offline dev).
- The auth form title is 32/600 ("Welcome back"); the workspace page heading is 30/600 ("Good morning, Mai"). Keep both as `display` 32 and `display` 30? Consolidate: `heading-xl: 32/600` for auth form titles, `display: 30/600` for workspace page headings. Auth wordmark 20/600, workspace wordmark 18/600 → two wordmark tokens (`wordmark-auth: 20/600`, `wordmark: 18/600`).
- Buttons/links are green `#4D8B70` on light, white on dark buttons `#173F35`.
- Uppercase eyebrows get `letter-spacing: 0.05em` (Figma shows ls:0 but uppercase labels look better slightly tracked; keep 0 to be literal).

## 3. Spacing, radius, elevation

- **Radius:** inputs 8, cards 12, sidebar nav items 8, primary buttons 12 (login/signup) but the forgot-password submit is r8 — divergence D-08: **r12 primary, r8 small**. Solar cells 5. Brand symbol: none (SVG).
- **Spacing scale:** 4, 8, 10, 12, 16, 18, 24, 28, 32, 48, 56, 64. Layout gaps: page content 24, overview metric row 16, cards' internal 8–16, fields 18 (inter-field), label→control 8, form internal 24.
- **Borders:** 1px `#DFE7E1` on inputs and cards; sidebar/cards use bg differences more than borders.
- **Elevation:** none in the file — no drop shadows anywhere. Flat design; separation by background (app `#F3F6F4` vs card `#FFFFFF`) and border. Do not add box-shadows.
- **Header:** 72px app header (mobile 390: 72px) / 80px auth header; padding 48px horizontal (auth), 32px (app shell).
- **Sidebar:** 232px fixed, white bg, 8 gap items, items 48px tall r8, active bg `#DDEFE4`, text 13/500.
- **Breakpoints** (from the Figma frame widths): desktop ≥ 1024 (frame 1440), tablet 768–1023 (frame 834), mobile < 768 (frame 390). Cutover at 1024 and 768.
- **Content max-width:** 1144px within the 1208px main area (dashboard grid 1440 − 232 sidebar − 64 padding = 1144).

## 4. Iconography

Handful of icons, all inline SVG, brand-styled:

- **Logo:** 32×32 brand symbol (rising-sun in gold `#E7D48C` over a solar panel in `#173F35`, hand-drawn vectors in the "Brand geometry" group). Recreate as `assets/logo.svg` + a white-on-green variant for the auth story.
- Nav icons: dashboard, upload, chart, settings, log-out (16px, stroke `#173F35` / `#4D8B70`, 1.5px stroke). The Figma nav items are text-only (no icons); we add icons? **No — stay literal:** nav is text-only.
- Icons inside inputs/actions: upload arrow (↑), menu (☰), eye/show. The "Show" toggle is a bordered box with "Show"/"Hide" text (11/600 `#4D8B70`), not an icon — keep that pattern.
- Status/checkbox: check mark `✓` (500/14) inside a bordered box (the Terms toggle is a bordered square, r8, `#DFE7E1` border).

## 5. Components (the shared/ui kit)

| Component | File | Variants / states |
|---|---|---|
| `sc-input` | `shared/ui/input/` | label + input + optional trailing "Show/Hide" control; states: default, focus (border `#4D8B70`), filled, error (border `#4D8B70` + helper text), disabled, mono/password (dots via `-webkit-text-security` or custom) |
| `sc-button` | `shared/ui/button/` | primary (bg `#173F35`, white 14/600, r12, 48px height), secondary/ghost (white bg, `#173F35` border), small (r8, 36px), loading (label → "Please wait. Submission is temporarily disabled." disabled), full-width |
| `sc-card` | `shared/ui/card/` | white bg, r12, optional padding 24; chart-card variant (title 18/600 + body) |
| `sc-alert` | `shared/ui/alert/` | inline message under/above form: 14/400 + 12/400 sub, green styling; variants: info, error, success — all green-family (error = `#173F35` text on `#DDEFE4` bg? or plain). Figma alert component "Alert / Message" exists with state variants Default/Checked/... |
| `sc-toggle` | `shared/ui/toggle/` | checkbox-style square r8 with `✓` — used for Terms + (removed) notifications |
| `sc-chip` | `shared/ui/chip/  ` | small pill for deltas + confidence; band chips (URGENT/SOON/MONITOR/OK) |
| `sc-table` | `shared/ui/table/` | preview table, checks table, benchmark table, history table — 13/400 cells, 13/500 header, row border `#DFE7E1` |
| `sc-metric` | `shared/ui/metric/` | the dashboard KPI card: sublabel 13/400, value 30/600, optional delta chip + illustrative label |
| `sc-spinner` | `shared/ui/spinner/` | for "Uploading…"/"Validating…"/"Processing…" inline states |
| Charts | `shared/charts/` | `sc-line-chart` (soiling trend, forecast curve), `sc-histogram` (distribution bins), `sc-box-plot` (quartiles), `sc-heatmap` (correlation matrix), `sc-scatter-plot` (scatter points) — custom SVG, all palettes from tokens |

## 6. Layout shells

**Auth shell** (login/signup/forgot) — 1440×1000: 80px white header (logo 32 + wordmark 20/600 `#173F35` + right tagline 12/400 `#718279`), body split 640px dark `#173F35` brand story (padding 64/56, eyebrow gold, 48px hero, 17/400 `#BED4C6` paragraph, 15-cell solar array 82×56 r5 gap 6 (grid 5×3, cells alternate `#4D8B70`/`#2B5D4C`), 3-bullet list 16/500 white, disclaimer 12/400 `#BED4C6`) + 800px white form area (form card 420px wide, internal gap 24).

**App shell** (workspace screens) — 1440×: 72px white header (logo + wordmark 18/600 + right "WORKSPACE / SOLAR FARM" eyebrow 11/500 + "Mai Ebrahim · Settings" 13/500 as a profile link), sidebar 232px ("MONITOR & MANAGE" eyebrow 10/600, 4-5 nav items 48px r8, "← Log out" at bottom), main area bg `#F3F6F4`, padding 32, page heading 30/600 + sub 14/400.

**Mobile app header** (390): logo + wordmark + "☰ Menu" button (20px 11/500) — the drawer pattern.

## 7. Copy tone

Sentence case, no colons after labels, helper text in calm gray-green, buttons imperative ("Log In", "Create Account", "Send reset link" — the last one changes per D9 to "Reset password"). No exclamation marks. Numbers use `1,280` thousand-separators; ratios show as percent; kWh/kW units appended.
