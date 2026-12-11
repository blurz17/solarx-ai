# Phase 5 — Cleaning recommendations

**Goal:** turn the soiling numbers into a ranked "clean these first" list with a reason and an estimated saving, plus an acknowledge flow.
**Prereqs:** phase 4 (soiling series). **Blocks:** nothing.

## Scope change from the 10 Dec decisions

The Notification preferences section is cancelled (confirmed by the user: "ايوا مش عايزين اشعارات" — `00-gap-analysis.md` §0.1), and there is no mail system or external integration. So this phase is **the recommendation engine only**: no notification rows, no threshold evaluation job, no email delivery, no notification bell. Tasks P5-05, P5-06 and P5-07 are cancelled.

What that removes from the build: the `notifications` table, the post-processing evaluation job, a delivery template, three endpoints, and the `predictionThresholdKw` setting.

## Why this is its own phase

The design has a Cleaning recommendation screen in the nav. The backend already contains the seed of the idea as free text: `LossPolicy` says "Schedule panel washing/cleaning and inspect nearby shading obstacles" and `InverterHealthPolicy` says "Schedule panel cleaning (dust/soiling)". This phase replaces string advice with a ranked, quantified list.

## Scoring (put it in `SolarX.Domain/Cleaning/CleaningPolicy.cs`)

```
priority = 0.45 * soilingRatioNorm      # how dirty, normalised against the fleet p95
         + 0.25 * lossPercentNorm       # how much energy is actually lost
         + 0.15 * trendNorm             # getting worse faster ranks higher
         + 0.15 * daysSinceCleanNorm    # overdue ranks higher
recoverableKwh = lostKwh(last 14 days) * cleaningEffectiveness(0.85)
estimatedSaving = recoverableKwh * tariffPerKwh   # tariff from workspace settings; null when unset
band = urgent (>= 0.75) | soon (>= 0.5) | monitor (>= 0.25) | ok
```

Every input is clamped and documented. `cleaningEffectiveness` and the weights are **policy constants**, named, in one place, with a unit test each. A panel is never `urgent` on low-confidence data (reuse `confidence` from phase 4).

## Endpoints

```http
GET /api/v2/recommendations/cleaning?plantId=&limit=50&band=
200 {
  "generatedAt": "...",
  "summary": { "urgent": 3, "soon": 9, "monitor": 14, "ok": 18, "totalRecoverableKwh": 1840.5 },
  "items": [ {
    "panelId": "...", "inverterKey": "Qf4GUc1pJu5T6c6", "plantName": "Demo solar farm",
    "soilingRatio": 0.19, "lossPercent": 14.2, "trend": 0.011,
    "priority": 0.81, "band": "urgent",
    "reason": "Soiling ratio up 3.1 points in 14 days; 14.2% below weather-adjusted expectation",
    "recoverableKwh": 412.3, "estimatedSaving": 61.85, "currency": "EGP",
    "lastCleanedAt": "2026-10-02", "confidence": 0.88
  } ]
}

POST /api/v2/recommendations/cleaning/{panelId}/acknowledge
{ "cleanedAt": "2026-12-10", "note": "Washed north array" }   → 200 { "panelId": "...", "lastCleanedAt": "..." }

GET /api/v2/recommendations/cleaning/history?panelId=&page=1
200 { "items": [ { "panelId": "...", "cleanedAt": "...", "note": "...", "by": "...", "soilingRatioBefore": 0.21 } ] }
```

`reason` is one sentence generated from the numbers, not a template of the whole payload.

## Tasks

P5-01 … P5-04 and P5-08 in `TODO.md`. **P5-05, P5-06, P5-07 are cancelled** (threshold job, notification endpoints, email delivery).

## Acceptance

- Ranking order on a fixture of 5 panels matches a hand-written expectation.
- Acknowledging a panel drops it to `ok` and it reappears only after the soiling ratio climbs again.
- No recommendation is ever `urgent` for a `suspect` or low-confidence panel.
- No code path writes a notification or sends an email.

## Out of scope

Crew scheduling, route optimisation, cost-of-crew modelling, weather-window recommendations ("clean Thursday"), any notification or alert delivery.
