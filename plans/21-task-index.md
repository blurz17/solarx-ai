# 06 · Task index — every TODO ID in one table

Quick lookup: task → phase file → area. Tick tasks in the phase file **in the same commit as the code** (repo convention).

| Task | Phase file | Area | One-liner |
|---|---|---|---|
| F1-01 | 10 | docs | Record D6 revision in repo docs — **done 11 Dec 2026** |
| F1-02 | 10 | styles | tokens/reset/global SCSS |
| F1-03 | 10 | styles | Inter font (fontsource) |
| F1-04 | 10 | assets | logo SVG + favicon + title |
| F1-05 | 10 | styles | typography mixins |
| F1-06 | 10 | core/http | API base URL token |
| F1-07 | 10 | core/http | ProblemDetails parser + spec |
| F1-08 | 10 | core/http | typed API client + spec |
| F1-09 | 10 | core/auth | auth store (signals) + spec |
| F1-10 | 10 | core/util | date/number formatters + specs |
| F1-11 | 10 | routing | routes skeleton + guards wiring |
| F1-12 | 10 | tooling | angular-eslint |
| F1-13 | 10 | tooling | test scripts sanity |
| F1-14 | 10 | docs | frontend-ng README |
| F2-01 | 11 | core/auth | auth.service methods + spec |
| F2-02 | 11 | core/auth | bootstrap restore + me validation |
| F2-03 | 11 | core/auth | refresh interceptor (single-flight) + spec |
| F2-04 | 11 | core/auth | guards + spec |
| F2-05 | 11 | shared/layout | AuthShell |
| F2-06 | 11 | shared/ui | sc-input + spec |
| F2-07 | 11 | shared/ui | sc-button + spec |
| F2-08 | 11 | shared/ui | sc-alert + spec |
| F2-09 | 11 | shared/ui | sc-toggle + spec |
| F2-10 | 11 | feature | login form + machine |
| F2-11 | 11 | feature | login server states |
| F2-12 | 11 | feature | login spec |
| F2-13 | 11 | feature | signup form + validators |
| F2-14 | 11 | feature | signup server states |
| F2-15 | 11 | feature | signup success + silent login + spec |
| F2-16 | 11 | feature | signup spec |
| F2-17 | 11 | feature | forgot form (D9) |
| F2-18 | 11 | feature | forgot states (404 copy!) |
| F2-19 | 11 | feature | forgot spec |
| F2-20 | 11 | routing | auth routes + redirect logic |
| F3-01 | 12 | shared/layout | AppShell |
| F3-02 | 12 | core | workspaces service + cache |
| F3-03 | 12 | shared/layout | sidebar nav + active state |
| F3-04 | 12 | feature | logout flow |
| F3-05 | 12 | shared/layout | page-heading |
| F3-06 | 12 | shared/layout | responsive drawer + spec |
| F3-07 | 12 | routing | feature stub routes |
| F3-08 | 12 | shared/ui | sc-empty-state |
| F4-01 | 13 | feature | dashboard store (parallel resources) + spec |
| F4-02 | 13 | feature | wire-shape models |
| F4-03 | 13 | feature | range + granularity controls |
| F4-04 | 13 | charts | chart kernel (scales/axes) + specs |
| F4-05 | 13 | charts | sc-line-chart + spec |
| F4-06 | 13 | charts | sc-histogram + spec |
| F4-07 | 13 | charts | sc-box-plot + spec |
| F4-08 | 13 | charts | sc-heatmap + spec |
| F4-09 | 13 | charts | sc-scatter-plot + spec |
| F4-10 | 13 | feature | KPI row + deltas + skeletons |
| F4-11 | 13 | feature | soiling trend card |
| F4-12 | 13 | feature | distribution card |
| F4-13 | 13 | feature | quartiles card |
| F4-14 | 13 | feature | correlation card |
| F4-15 | 13 | feature | scatter card |
| F4-16 | 13 | feature | empty states |
| F4-17 | 13 | feature | dashboard page spec |
| F5-01 | 14 | core/http | polling service + spec |
| F5-02 | 14 | feature | wizard state machine |
| F5-03 | 14 | feature | datasets.service + spec |
| F5-04 | 14 | feature | step 1 upload card |
| F5-05 | 14 | feature | step 2 validate + checks + preview |
| F5-06 | 14 | feature | step 3 process + redirect |
| F5-07 | 14 | feature | upload error states (413/415/503/net) |
| F5-08 | 14 | feature | dataset detail page |
| F5-09 | 14 | feature | datasets list page |
| F5-10 | 14 | feature | audit view (AuditResponse renderer) |
| F5-11 | 14 | feature | wizard spec |
| F5-12 | 14 | shared/ui | virtual table helper |
| F6-01 | 15 | feature | models store |
| F6-02 | 15 | feature | evaluation metrics card |
| F6-03 | 15 | feature | benchmark table (active/winner) |
| F6-04 | 15 | feature | active model selector (PUT) |
| F6-05 | 15 | feature | feature importances bars |
| F6-06 | 15 | feature | full benchmark table (collapsible) |
| F6-07 | 15 | feature | models spec |
| F7-01 | 16 | feature | settings store |
| F7-02 | 16 | feature | profile card + states |
| F7-03 | 16 | feature | change-password card + states |
| F7-04 | 16 | feature | workspace card |
| F7-05 | 16 | — | verify D8/D7 omissions |
| F7-06 | 16 | feature | settings spec |
| F8-01 | 17 | feature | cleaning store (optimistic ack) |
| F8-02 | 17 | feature | summary chips + filters |
| F8-03 | 17 | feature | ranked list (table→cards) |
| F8-04 | 17 | feature | acknowledge dialog |
| F8-05 | 17 | feature | history page |
| F8-06 | 17 | feature | empty state |
| F8-07 | 17 | feature | sorting |
| F8-08 | 17 | feature | cleaning spec |
| F9-01 | 18 | feature | simulator store + form |
| F9-02 | 18 | feature | simulator result card |
| F9-03 | 18 | feature | simulator errors |
| F9-04 | 18 | feature | loss assessment screen |
| F9-05 | 18 | feature | loss status mapping |
| F9-06 | 18 | feature | forecast store + params |
| F9-07 | 18 | feature | daily cards |
| F9-08 | 18 | feature | hourly chart |
| F9-09 | 18 | feature | fallback banner |
| F9-10 | 18 | feature | engine specs |
| F10-01 … F10-11 | 19 | responsive/a11y | breakpoint + a11y passes |
| F11-01 … F11-10 | 20 | hardening | titles, 404, errors, tests, build, docs |

Total: 14 + 20 + 8 + 17 + 12 + 7 + 6 + 8 + 10 + 11 + 10 = **123 tasks**.
