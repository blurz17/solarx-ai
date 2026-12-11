# 05 · Screen Specs — build sheet per screen

For every screen: layout, exact copy, data sources, and the state matrix (every state must be reachable from a real API response — `03-backend-gap-analysis.md`). Copy strings are final; they come from the Figma text nodes (with D7/D8/D9 adjustments) plus the React reference app where the backend owns the wording.

---

## 1. Shared shells

### 1.1 Auth shell (login/signup/forgot)

- **Header 80px:** logo 32×32 + "SolarClean AI" (20/600 `#173F35`) + right: "AI-powered monitoring. Clearer decisions." (12/400 `#718279`).
- **Left brand panel 640px, `#173F35`, padding 64/56:**
  - eyebrow "SOLAR INTELLIGENCE, SIMPLIFIED" (12/600 `#E7D48C`)
  - hero "Cleaner panels.\nSmarter decisions." (48/600 white, lh 69.6)
  - paragraph "Turn panel and environmental data into clear, actionable cleaning insights." (17/400 `#BED4C6`)
  - solar array graphic: 15 cells 82×56 r5, 5×3 grid, colors `#4D8B70` (first 5) / `#2B5D4C` (rest)
  - eyebrow "FROM DATA TO A CLEAR NEXT STEP" (11/600 `#E7D48C`)
  - list (16/500 white): "Monitor soiling" / "Understand the prediction" / "Plan maintenance with confidence"
  - footnote "Decision support, not an automatic cleaning instruction." (12/400 `#BED4C6`)
- **Right form area 800px:** centered 420px form column (gap 24). This panel is identical on all three screens — build once as `AuthBrandPanel` + `AuthFormArea`.

### 1.2 App shell (all workspace screens)

- **Header 72px:** logo + "SolarClean AI" (18/600) + right cluster: "WORKSPACE / SOLAR FARM" (11/500, from `GET /workspaces/current`.name, uppercased) + "{{displayName}} · Settings" (13/500, link → /settings). Mobile 390: logo + wordmark + "☰ Menu".
- **Sidebar 232px:** eyebrow "MONITOR & MANAGE" (10/600) + primary workspace nav (48px r8, 13/500): Dashboard, Upload dataset, Datasets, Model evaluation, Cleaning recommendations, Predictions, Loss assessment, Forecast, Settings; active bg `#DDEFE4`. Dataset detail/audit and cleaning history are contextual child routes reached from their parent screens. Bottom: "← Log out" → POST logout → /login. Tablet: collapsed to icon rail? → design shows tablet sidebar collapsed behind menu — implement drawer at <1024.
- **Main:** bg `#F3F6F4`, padding 32 (mobile 16), max-width 1144, page heading 30/600 + sub 14/400 `#718279`.

---

## 2. 01 · Login (`/login`)

- Form intro: "Welcome back" (32/600 `#173F35`) / "Sign in to your solar workspace." (14/400 `#718279`)
- Fields (gap 18, label 13/500, input 14/400, border `#DFE7E1` r8):
  - Email — label "Email address", placeholder "you@company.com"
  - Password — label "Password", placeholder "Enter your password", trailing "Show"/"Hide" box (11/600 `#4D8B70`)
- Options row: "Forgot password?" link (14/600 `#4D8B70`) + **"Remember me" toggle (D-13)** right-aligned
- Primary button "Log In" (48px, r12, `#173F35`)
- Footer: "New to SolarClean AI? Create an account" link → /signup
- Client validation messages: "Email is required." / "Password is required." / "Please enter a valid email address."
- Server states: `invalid_credentials` (401) → alert "Invalid email or password." + "Check your details and try again, or reset your password."; 429 → "Too many attempts. Please try again in a moment." (+ countdown if Retry-After); submitting → "Please wait. Submission is temporarily disabled."; network → "Can't reach the server. Check your connection."
- The "Prototype input guidance" line under the form is DROPPED (D7).

## 3. 02 · Sign up (`/signup`)

- Intro: "Create your account" / "A clearer view of your solar performance starts here."
- Fields: Full name ("Full name", placeholder "Mai Ebrahim") · Email ("Email address", "you@company.com") · Password (+ policy hint 12/400 "Password requirements will follow your organization's configured policy.") · Confirm password ("Confirm password", "Re-enter your password", + Show/Hide)
- Terms row (D-12): sc-toggle + "I agree to the Terms and Conditions" (12/400). The "Read Terms and Conditions" link is dropped.
- Primary button "Create Account"
- Footer: "Already have an account? Log in" → /login
- Client errors: "Name is required." / "Email is required." / "Password is required." / "Please confirm your password." / "Confirm Password must match Password." / "Terms and Conditions must be accepted."
- Server states: 400 → map `errors` to fields (password policy message shown under Password); 409 `email_taken` → email field "An account with this email already exists."; submitting; network.
- Success card (replaces form): "Account created" (32/600) / "Your account is ready. Continue to explore your workspace." / button "Continue to dashboard" → silent login → /dashboard.

## 4. 03 · Forgot password (`/forgot-password`) — D9 flow

- Intro: "Forgot your password?" / "Enter your email and set a new password." *(replaces the reset-link copy)*
- Fields: Email · New password (with Show/Hide) · Confirm new password
- Primary button "Reset password"
- Footer: "← Back to log in" → /login
- Client errors: "Email is required." / "Please enter a valid email address." / "Passwords must match."
- Server: 404 `not_found` → alert **"Email doesn't exist. Contact admin."** + Back link; 400 → field errors (password policy); 204 → success card "Password updated" / "Your password has been reset. All other sessions were signed out." / "Back to log in".
- On 204: clear any local tokens (server revoked everything).

## 5. 04 · Dashboard (`/dashboard`)

Layout (desktop, 1-column stack, gap 24):

1. **Page heading:** "Good morning, {{displayName}}" (time-of-day greeting: morning/afternoon/evening) / "A clear view of your solar operation."
2. **KPI row (5 cards, 3+2 grid or 5-across ≥1280, 3-across tablet, 1-across mobile):** labels "Total solar panels" (`totalPanels`), "Average soiling ratio" (`averageSoilingRatio`, %), "Panels requiring cleaning" (`panelsRequiringCleaning`), "Fleet performance ratio" (`fleetPerformanceRatio`), "Energy lost" (`energyLostKwh`, kWh). Delta chips where `deltas` exist: ▲/▼ + value vs previous `periodDays`. Sub-label: "derived from performance ratio, weather-corrected" on the soiling card (D-15). Data: `GET /analytics/kpis`. "Illustrative total" sub-labels are dropped (they were prototype hints).
3. **Soiling trend card:** title "Soiling over time" (18/600) + `sc-line-chart` (avg line + p90 band, 30-day default) + granularity control (day/week) + confidence note (D-14). Data: `GET /analytics/soiling-trend`.
4. **Distribution card:** title "Distribution" + feature select (irradiation / module temperature / hour) + `sc-histogram` + stats line (min/max/mean/median/count). Data: `GET /analytics/distribution?feature=…&bins=20`.
5. **Box plot card:** title "Box plot" + single-value feature select (default Irradiation) + `sc-box-plot` with quartiles, non-outlier whiskers, labeled quartile values and separately marked outliers. Data: `GET /analytics/quartiles?features=…`.
6. **Correlation card:** title "Correlation heatmap" + `sc-heatmap`. Data: `GET /analytics/correlation`.
7. **Scatter card:** title "Scatter plot" + x/y selects + `sc-scatter-plot` + "showing N of M points (sampled)" when `sampled`. Data: `GET /analytics/scatter?x=&y=`.
8. Empty state (no processed dataset): each card shows `sc-empty-state` "Upload a dataset to see {chart}" + CTA → /upload. (Backend returns empty arrays / zeros for empty workspaces; treat 0 totalPanels + empty points as empty.)

## 6. 05 · Upload dataset (`/upload`) — the wizard

Steps header: "01 Upload → 02 Validate → 03 Process" (12/500) + "A valid dataset is required before generating results."

**Step 1 — Upload:** dropzone card ("Drag and drop your dataset here" / "or select a file from your device" / "Browse files" button / "CSV · 20 MB" hint). Selected: file name + size + "Upload dataset" primary + "Cancel". Errors: 413 "File is larger than 20 MB." / 415 "Only .csv files are supported." / network "Upload failed. Please try again." / 503 "The server is unavailable. Please try again later."
**Step 2 — Validate:** poll `GET /datasets/{id}` (2 s). Progress bar (`progress` 0..1) + "Validating…". Terminal `validated` → checks table (code, severity chip, message, fixHint, affectedRows) + preview button → `GET /preview?rows=20` (sc-table, first five rows highlighted like the design's "The first Five Rows Of data"). Terminal `invalid` → checks table with error rows highlighted; "Choose a different file" CTA.
**Step 3 — Process:** "Process dataset" primary → `POST /datasets/{id}/process` → poll to `processed|failed`; then redirect to `/datasets/{id}/audit`.
**Audit view** (`/datasets/:id/audit`): summary metric row (activeReadings, inverterCount, avg actual/expected/loss, fleet PR, healthy/warning/critical counts) + algorithm select + plant filter + inverter table (virtualized; status chips from `status`) + daily trend `sc-line-chart`. 409 `dataset_not_processed` → empty state with "Process this dataset first" CTA.

The "CSV · Excel if enabled by your backend" line is dropped — CSV only.

## 7. 08 · Model evaluation (`/models`)

- Page heading: "Model evaluation" / "Understand the model before relying on its results."
- **Workspace evaluation card** (`GET /workspaces/current/evaluation`): "Your workspace metrics" — dataset range (rows, from→to), metric tiles MAE / RMSE / R² / MAPE / samples (null → "Awaiting your first processed dataset").
- **Benchmarks table** (`benchmarks[]`): algorithm, name, winner badge, **active badge** (`isActive`), test MAE, test R². From the same payload.
- **Active model selector card:** current `activeModelId` + "Configured" / "Awaiting" chip; radio list of algorithms (from `GET /models` algorithms[]: id, name, isLoaded); "Save" → `PUT /workspaces/current/model` → 400 `unknown_model` shows the valid ids from `detail`.
- **Feature importances card:** horizontal bars (feature label + importance) — `sc-histogram`-style bars, no new chart.
- Static reference section from `GET /models` (target, totalModels, loaded algorithms, full benchmarks with train/val/test columns) collapsible "Full benchmark table".

## 8. 09 · Settings (`/settings`) — D8-modified

- Page heading: "Settings" / "Manage your profile and preferences."
- **Profile card:** "Profile information" / "Sample account details for this demo workspace." *(keep? — "Sample account details…" is prototype-y; replace with "Your account details.")* Fields: Full name (displayName), Email address. Save → `PUT /settings/profile`. States: saving / "Changes saved." inline / 400 field errors / 409 email_taken.
- **Change password card:** "Change password" / "Leave these fields empty to keep your current password." Fields: Current password, New password, Confirm new password (+ Show/Hide each). Save → `POST /auth/change-password`. 400 `invalid_current_password` → "Your current password is incorrect." Empty body = no-op → also "Changes saved."
- **Workspace card** (`GET /workspaces/current`): "Workspace" — name, plan, panel count, plant count, created date, "DEMO" chip when `isDemo`.
- **Notification preferences card: NOT BUILT (D8).** "Preview save error and recovery →" links: dropped (D7).

## 9. Cleaning (`/cleaning`) — contract-driven (D-01/D-02)

- Page heading: "Cleaning recommendations" / "Panels ranked by recoverable energy." *(copy: ours)*
- Summary chips row: URGENT n / SOON n / MONITOR n / OK n / "Recoverable: X kWh" (`summary`).
- Filter row: band filter chips (active = filled), sort dropdown (priority | soiling | recoverable).
- Table rows: band chip · panelId (mono) · inverterKey · plantName · soiling % · loss % · trend (▲/▼/→) · priority score bar · reason (truncated, expandable) · recoverableKwh · acknowledge button.
- Acknowledge dialog: "Mark panel as cleaned" — cleanedAt date (default today), note textarea → `POST …/acknowledge` → row leaves the ranked list with a snackbar/inline "Panel marked as cleaned."
- History route `/cleaning/history`: sc-table (panelId, cleanedAt, note, by, soilingRatioBefore).
- Empty state: "No recommendations yet — process a dataset first."

## 10. Predictions · Simulator (`/predictions`)

- Page heading: "Power simulator" / "Estimate AC power from weather conditions."
- Form card: 7 weather inputs (irradiation 0–1.5, ambientTemperature, moduleTemperature, relativeHumidity, cloudCover, windSpeed, hour 0–23) + algorithm select + inverterCount (1–500, default 1) — **send all seven fields always**.
- Result card: perInverterKw + stationTotalKw big metrics + model comparison table (models[]) + derived features readout.
- Errors: 400 validation_failed → field mapping (`errors.weather.irradiation` etc.).

## 11. Loss assessment (`/loss-assessment`)

- Form card: actualAcPowerKw + the same 7 weather fields + algorithm.
- Result card: expected vs actual, loss kW/%, performance ratio, status badge (`status` + `statusLabel`), diagnosis, recommendation.
- Status colors: HEALTHY `--sc-band-ok`, WARNING `--sc-band-monitor`, CRITICAL* `--sc-band-urgent`, STANDBY neutral.

## 12. Forecast (`/forecast`)

- Form card: latitude, longitude (defaults 12.97/77.59), days 1–7 (default 3), inverterCount, algorithm.
- Daily cards row: date, peakStationKw, totalEnergyKwh, peakHour, averageCloudCover, maxTemperatureC.
- Hourly chart card: `sc-line-chart` of predictedStationTotalKw by time (x = hour), with irradiation overlay? → single series (predictedStationTotalKw) to stay simple; tooltip shows the row.
- `source` banner when not `open-meteo`: "Live weather unavailable — showing a clear-sky estimate."

## 13. Datasets list (`/datasets`)

- sc-table: filename, status chip, created, processed, actions (open detail, reprocess, delete).
- Delete confirm dialog → `DELETE /datasets/{id}` → row removed.
- Empty state: "No uploads yet" + CTA → /upload.

---

## 14. Responsive matrix

| Screen | 1440 (desktop) | 834 (tablet) | 390 (mobile) |
|---|---|---|---|
| Auth | split 640/800 | story panel hidden, form centered | form full-bleed 16px padding |
| Dashboard | KPI 5-across, cards full width | KPI 3-across, cards full width | KPI 1-across, charts 100% w, horizontal scroll for tables |
| Upload wizard | 3-col step header, centered card | same, tighter | steps stacked, dropzone full width |
| Models | 2-col (selector + metrics), benchmarks full | stacked | stacked |
| Settings | 2-col (profile+password / workspace) | stacked | stacked |
| Cleaning | full table | table → card list | card list |
| Simulator/loss/forecast | 2-col (form + result) | stacked | stacked |

(All breakpoints: 1024px, 768px — 01-design-system.md §3.)
