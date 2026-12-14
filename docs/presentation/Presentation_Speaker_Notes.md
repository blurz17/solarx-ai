# SolarX — 14-Slide Rubric Presentation Speaker Notes & Live Demo Plan

**Team:** Ahmed Abdelrahman (`ML Modeling & Evaluation`) · Abdallah Ghazal (`Frontend Angular`) · Mai Ebrahim (`UI / UX`) · Yousef Sarhan (`Backend`) · Yousef Mustafa (`Backend`)  
**Supervisors:** Asmaa Naguib · Salma Ali

---

### Slide 01 — Cover: Solar AC Power Prediction, Loss & Forecasting
- **Speaker:** Ahmed Abdelrahman (25s)
- **Talking Points:** Welcome the evaluation panel and thank our supervisors Asmaa Naguib and Salma Ali. Introduce **SolarX**: an end-to-end AI and cloud engineering platform for weather-driven solar AC power estimation, production gap diagnostics, and 1–7 day generation forecasting.

### Slide 02 — TEAM: Five students, two supervisors.
- **Speaker:** Ahmed Abdelrahman (20s)
- **Talking Points:** Introduce the team roles: Ahmed Abdelrahman (ML Modeling & Evaluation), Abdallah Ghazal (Frontend Angular), Mai Ebrahim (UI/UX), and Yousef Sarhan & Yousef Mustafa (Backend), supervised by Asmaa Naguib and Salma Ali.

### Slide 03 — AGENDA: What this presentation covers — plus our live demo.
- **Speaker:** Ahmed Abdelrahman (20s)
- **Talking Points:** Outline our structure: a concise 2-slide overview of the solar baseline problem and ML benchmarks, followed directly by the 4 evaluation pillars (**1. UI/UX, 2. Deployment, 3. Market Readiness, 4. GitHub & Documentation**), and concluding with a **live interactive browser demo** of the application.

### Slide 04 — 01 · Problem & Product Scope (1/2)
- **Speaker:** Ahmed Abdelrahman (40s)
- **Talking Points:** Explain why raw `340 kW` inverter meters are ambiguous: under `0.42 kW/m²` cloudy skies `340 kW` means `0 kW` loss, whereas under `0.78 kW/m²` clear sun `340 kW` hides a `105 kW` (`23.6%`) system fault. SolarX solves this across 3 capabilities: **AC Power Prediction**, **Expected-vs-Actual Loss Diagnostics**, and **1–7 Day Live Weather Forecasting**.

### Slide 05 — 01 · Problem & ML Foundation (2/2)
- **Speaker:** Ahmed Abdelrahman (45s)
- **Talking Points:** Summarize our chronological split on `77,098` daytime readings (`53,338` Train / `11,968` Val / `11,792` unseen Test) using 9 pure weather and cyclical sun-hour features (excluding inverter IDs so faulty units aren't memorized). **Gradient Boosting** wins with `86.50 kW` Test MAE (`-29.5%` vs. Linear Regression) and zero-overfitting `R² = 0.7410 / 0.7402 / 0.7394`, exposing `496` daytime `0-kW` outages.

### Slide 06 — 1 · UI / UX (1/2): Flow, Visual Consistency & Responsiveness
- **Speaker:** Mai Ebrahim & Abdallah Ghazal (50s)
- **Talking Points:** Highlight our Angular 22 UX architecture: (1) **Clear User Flow** via 1-click top pill tabs (`Simulator → Loss Audit → Forecast → Benchmarks → Guide`) and weather/city presets with zero login friction for core tools; (2) **Consistent Design** with unified typography, semantic color coding, and Light/Dark themes; (3) **Responsiveness** via fluid CSS grids, scrollable diagnostic tables, and our animated `SolarVisualTwin` SVG.

### Slide 07 — 1 · UI / UX (2/2): Validation, Error Handling & Result Explanations
- **Speaker:** Mai Ebrahim & Abdallah Ghazal (50s)
- **Talking Points:** Show our dual-layer input guardrails: instant Angular inline range errors (e.g., `Irradiation 2.4 > 1.5 kW/m²`, `.csv` & `≤ 20 MB` checks with per-row fix hints) backed by ASP.NET Core RFC 7807 `ProblemDetails`, retry banners, and labeled weather fallbacks. Every screen translates raw ML numbers into plain-English **Result Explanations**, **Diagnoses**, and **Recommended Actions**.

### Slide 08 — 2 · Deployment (1/2): Live Cloud URLs & Stable Backend
- **Speaker:** Yousef Sarhan (50s)
- **Talking Points:** Present our live production stack: Angular 22 on **Vercel** (`solarx-ai.vercel.app`) communicating over HTTPS `/api/v2` with **ASP.NET Core 10** on **Render** (`solarx-ai.onrender.com`), **Neon PostgreSQL 16**, and a private loopback **Python 3.13 FastAPI ML sidecar** (`127.0.0.1:8001`). Stability is enforced via `/health/ready`, rate limiting, Workstation GC (`~294 MB` total RSS), and 3-tier weather failover (`Open-Meteo → MET Norway → Clear-Sky`).

### Slide 09 — 2 · Deployment (2/2): Reproducible Setup
- **Speaker:** Yousef Mustafa (45s)
- **Talking Points:** Explain how anyone reproduces SolarX deterministically: a multi-stage root `Dockerfile` compiling `.NET 10` and installing pinned `ai-service/requirements.txt` on `python:3.13-slim`, `global.json` SDK pinning, `package-lock.json`, automatic EF Core startup migrations (`SOLARX_AUTO_MIGRATE=true`), and 1-command local scripts (`start_local.ps1` / `dotnet test SolarX.slnx`).

### Slide 10 — 3 · Market Readiness (1/3): Value Proposition & Competitor Comparison
- **Speaker:** Mai Ebrahim (45s)
- **Talking Points:** Contrast SolarX against 3 alternatives: desktop simulators like **PVsyst/SAM** only model theoretical designs pre-build; **Inverter OEM portals** show raw kW without an ML weather baseline; **Pyranometer stations** require `$10,000+` hardware CAPEX. SolarX delivers live operational loss detection and 7-day forecasting at `$0` hardware CAPEX.

### Slide 11 — 3 · Market Readiness (2/3): Business Model & Sustainability
- **Speaker:** Ahmed Abdelrahman (40s)
- **Talking Points:** Present our simple monthly SaaS pricing for solar plant owners and maintenance teams: **Starter (`$29/mo`, up to 10 inverters)**, **Pro (`$99/mo`, up to 100 inverters with CSV Loss Audit & Alerts)**, and **Enterprise (`$299+/mo`, unlimited plants & API)**. Catching even a single faulty inverter saves thousands of dollars in lost power, paying back a full year of SolarX — while recovering clean energy from existing panels, saving desert washing water, and preventing overheating e-waste.

### Slide 12 — 3 · Market Readiness (3/3): Clearly Stated Limitations & Next Steps
- **Speaker:** Abdallah Ghazal (45s)
- **Talking Points:** State our 5 engineering boundaries transparently: 34-day training window, unnormalized `kWp` capacity scale across different plant sizes, residual-based attribution needing field verification, `20 MB` batch CSV uploads vs. live streaming, and `512 MB` free-tier cold starts — paired directly with our 4-step commercialization roadmap (12-month MENA data, `kW/kWp` scaling, Modbus/MQTT streaming, and P10/P90 MLOps).

### Slide 13 — 4 · GitHub and Documentation
- **Speaker:** Yousef Sarhan & Yousef Mustafa (45s)
- **Talking Points:** Walk through `github.com/blurz17/solarx-ai`: complete `README.md` with setup, Docker, API examples, and screenshots; strict `.NET 10` Clean Architecture + modular Angular 22 code; `docs/USER_GUIDE.md` + `openapi.yaml` + live Scalar docs (`/scalar/v1`); and `150+` collaborative commits across team branches.

### Slide 14 — Thank You (+ Transition to Live Demo)
- **Speaker:** All Team Members (15s → Live Demo)
- **Talking Points:** Thank the jury and transition directly to the live web application (`Simulator`, `Loss & Health Audit`, `Forecast`, and `Scalar API Docs`) before taking questions.
