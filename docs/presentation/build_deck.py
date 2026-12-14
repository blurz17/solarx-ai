r"""Build the 14-slide SolarX Presentation focused strictly on the Evaluation Rubric
(+ Cover, Team, Agenda, concise Problem/ML overview, and Thank You — leaving the live walkthrough for the demo):
  01. Cover (SolarX: AC Power Prediction, Loss & Forecasting — no DEPI)
  02. Team (Five students with exact roles + two supervisors without subtitle text)
  03. Agenda (Overview + 4 Rubric Pillars + Live Demo)
  04. Overview (1/2) — The Problem & 3 Core Capabilities
  05. Overview (2/2) — Dataset & 4-Model Benchmark Summary
  06. Pillar 1: UI / UX (1/2) — Clear User Flow, Consistent Design & Responsiveness
  07. Pillar 1: UI / UX (2/2) — Input Validation, Error Handling & Result Explanations
  08. Pillar 2: Deployment (1/2) — Live Working URLs & Stable Backend / API
  09. Pillar 2: Deployment (2/2) — Reproducible Setup (Multi-Stage Docker, Pinned Deps & Scripts)
  10. Pillar 3: Market Readiness (1/3) — Value Proposition & Competitor Comparison
  11. Pillar 3: Market Readiness (2/3) — Business Model & Sustainability Idea
  12. Pillar 3: Market Readiness (3/3) — Clearly Stated Limitations & Guardrails
  13. Pillar 4: GitHub and Documentation — README, Clean Code, Docs & Team Commits
  14. Closing — Clean "Thank You"
"""
import asyncio, json, os
from PIL import Image
from pptx import Presentation
from pptx.util import Emu

ROOT = r"e:\MY-PROJECTS\solar panel"
PRES = os.path.join(ROOT, "docs", "presentation")
ASSETS = os.path.join(PRES, "assets")
SLIDES = os.path.join(PRES, "slides")
os.makedirs(SLIDES, exist_ok=True)

# Clean out any older slide_15..19 files so folder strictly contains our 14 slides
for fn in os.listdir(SLIDES):
    if fn.startswith("slide_"):
        os.remove(os.path.join(SLIDES, fn))

with open(os.path.join(ASSETS, "real_stats.json"), "r", encoding="utf-8") as f:
    STATS = json.load(f)

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;-webkit-font-smoothing:antialiased}
.slide{position:relative;width:1920px;height:1080px;padding:56px 88px 72px;overflow:hidden}
.dark{background:radial-gradient(1100px 700px at 88% 8%,rgba(185,28,28,.40),transparent 62%),radial-gradient(900px 600px at 4% 104%,rgba(250,204,21,.10),transparent 60%),#171717;color:#FAF7F0}
.light{background:#FAF7F0;color:#171717}
.light::before{content:"";position:absolute;left:0;top:0;width:100%;height:10px;background:linear-gradient(90deg,#B91C1C,#EF4444 60%,#FACC15)}
.kicker{display:flex;align-items:center;gap:14px;font-size:20px;font-weight:800;letter-spacing:.15em;text-transform:uppercase;margin-bottom:12px}
.kicker i{display:block;width:42px;height:6px;border-radius:3px;background:#FACC15}
.light .kicker{color:#B91C1C}.light .kicker i{background:#B91C1C}
.dark .kicker{color:#FACC15}
h1{font-size:82px;line-height:1.03;font-weight:800;letter-spacing:-.025em}
h2{font-size:48px;line-height:1.09;font-weight:800;letter-spacing:-.02em;max-width:1720px}
h2 em,h1 em{font-style:normal;color:#EF4444}
.dark h2 em,.dark h1 em{color:#FACC15}
.sub{font-size:25px;font-weight:600;opacity:.86;line-height:1.35}
.foot{position:absolute;left:88px;right:88px;bottom:24px;display:flex;justify-content:space-between;font-size:16.5px;font-weight:700;opacity:.55;letter-spacing:.04em}
.card{border-radius:22px;padding:22px 26px}
.dark .card{background:rgba(255,255,255,.06);border:1.5px solid rgba(250,247,240,.16)}
.light .card{background:#fff;border:1.5px solid #E7DFCF;box-shadow:0 10px 28px rgba(23,23,23,.055)}
.big{font-weight:800;letter-spacing:-.03em;line-height:1.06}
.red{color:#B91C1C}.bred{color:#EF4444}.yel{color:#FACC15}.grn{color:#4ADE80}.mut{opacity:.72}
.pill{display:inline-block;padding:8px 18px;border-radius:999px;font-size:18.5px;font-weight:700;border:1.5px solid}
.dark .pill{border-color:rgba(250,204,21,.55);color:#FACC15;background:rgba(250,204,21,.08)}
.light .pill{border-color:#B91C1C55;color:#B91C1C;background:#B91C1C0f}
img.shot{border-radius:18px;box-shadow:0 18px 48px rgba(0,0,0,.22);border:1.5px solid rgba(23,23,23,.12)}
.dark img.shot{border-color:rgba(250,247,240,.2)}
.grid{display:grid;gap:20px}
.flow{display:flex;align-items:stretch;gap:0}
.arrow{display:flex;align-items:center;justify-content:center;width:46px;font-size:40px;font-weight:800;flex-shrink:0}
.dark .arrow{color:#FACC15}.light .arrow{color:#B91C1C}
.tag{font-size:16.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
.cap{font-size:18px;font-weight:600;opacity:.78;margin-top:8px;line-height:1.34}
.lbl{font-size:20px;font-weight:600;opacity:.88;line-height:1.36}
.term{background:#111111;border:1.5px solid rgba(250,204,21,.35);border-radius:18px;overflow:hidden;box-shadow:0 16px 42px rgba(0,0,0,.32)}
.term-hd{background:#1E1E1E;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,.1)}
.dots{display:flex;gap:7px}.dots b{display:block;width:11px;height:11px;border-radius:50%}
.term-ttl{font-family:Consolas,'Courier New',monospace;font-size:14.5px;font-weight:700;color:#FAF7F0;opacity:.82}
.term-bd{padding:15px 19px;font-family:Consolas,'Courier New',monospace;font-size:15.8px;line-height:1.46;color:#E5E7EB;white-space:pre-wrap}
.ok{color:#4ADE80;font-weight:700}.ky{color:#FACC15;font-weight:700}.kr{color:#F87171;font-weight:700}.cm{color:#9CA3AF}
"""


def term_box(title, body_html, style=""):
    return (
        f'<div class="term" style="{style}">'
        f'<div class="term-hd"><div class="dots"><b style="background:#EF4444"></b><b style="background:#FACC15"></b><b style="background:#22C55E"></b></div>'
        f'<div class="term-ttl">{title}</div></div>'
        f'<div class="term-bd">{body_html}</div></div>'
    )


def page(cls, body, n, foot=True):
    f = (
        f'<div class="foot"><span>SolarX · AI Solar AC Power Prediction, Loss Diagnostics &amp; Forecasting</span>'
        f'<span>{n:02d}</span></div>'
        if foot else ""
    )
    return (
        f'<!doctype html><html><head><meta charset="utf-8"><link rel="preconnect" href="https://fonts.googleapis.com">'
        f'<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet">'
        f'<style>{CSS}</style></head><body><div class="slide {cls}">{body}{f}</div></body></html>'
    )


slides = []


def add(cls, body, foot=True):
    slides.append(page(cls, body, len(slides) + 1, foot))


# ===============================================================================================
# SLIDE 01: COVER (dark — zero DEPI branding)
# ===============================================================================================
add("dark", """
<img src="../assets/solar_cutaway.png" style="position:absolute;right:-40px;top:52px;width:1180px">
<div style="position:relative;width:890px;margin-top:46px">
 <div class="kicker"><i></i>SolarX · AI &amp; Full-Stack Solar Analytics Platform</div>
 <h1 style="font-size:80px">Solar AC Power<br>Prediction, <em>Loss &amp;<br>Forecasting</em></h1>
 <p class="sub" style="margin-top:22px;max-width:780px;font-size:28px;color:#FAF7F0;opacity:.92">Weather-Driven Performance Estimation, Production Gap Diagnostics, and 1–7 Day Solar Yield Forecasting</p>
 <div style="margin-top:28px;display:flex;gap:14px">
  <span class="pill">SolarX Platform</span>
  <span class="pill">ML · ASP.NET Core 10 · Angular 22</span>
 </div>
 <div class="card" style="margin-top:32px;max-width:770px;padding:22px 28px;background:rgba(23,23,23,.82);backdrop-filter:blur(8px);border-color:rgba(250,204,21,.36)">
  <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid rgba(250,247,240,.14)">
   <span class="tag yel" style="font-size:15.5px">Supervisors</span>
   <span style="font-size:23px;font-weight:800;color:#FAF7F0">Asmaa Naguib &nbsp;·&nbsp; Salma Ali</span>
  </div>
  <div style="padding-top:14px">
   <div class="tag bred" style="font-size:15px;margin-bottom:8px">Team Members</div>
   <div style="font-size:20px;font-weight:700;color:#FAF7F0;line-height:1.55;opacity:.95">
    Ahmed Abdelrahman &nbsp;·&nbsp; Abdallah Ghazal &nbsp;·&nbsp; Mai Ebrahim<br>
    Yousef Sarhan &nbsp;·&nbsp; Yousef Mustafa
   </div>
  </div>
 </div>
</div>""", foot=False)

# ===============================================================================================
# SLIDE 02: TEAM — Exact Requested Roles + Supervisors With Zero Subtitle Text (light)
# ===============================================================================================
students = [
    ("AA", "Ahmed Abdelrahman", "ML Modeling &amp; Evaluation", "#B91C1C"),
    ("AG", "Abdallah Ghazal", "Frontend Angular", "#EF4444"),
    ("ME", "Mai Ebrahim", "UI / UX", "#D97706"),
    ("YS", "Yousef Sarhan", "Backend", "#B91C1C"),
    ("YM", "Yousef Mustafa", "Backend", "#171717"),
]
supervisors = [
    ("AN", "Asmaa Naguib"),
    ("SA", "Salma Ali"),
]
add("light", f"""
<div class="kicker"><i></i>TEAM</div>
<h2>Five students, <em>two supervisors.</em></h2>
<div class="grid" style="grid-template-columns:repeat(5,1fr);margin-top:36px;gap:20px">
 {''.join(
     f'<div class="card" style="padding:34px 20px;border-top:8px solid {c};display:flex;flex-direction:column;align-items:center;text-align:center">'
     f'<div style="width:94px;height:94px;border-radius:50%;background:{c};color:{"#FACC15" if c=="#171717" else "#FAF7F0"};display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;letter-spacing:.04em;box-shadow:0 10px 24px rgba(0,0,0,.14)">{ini}</div>'
     f'<div class="big" style="font-size:25px;margin:22px 0 12px">{nm}</div>'
     f'<span class="pill" style="font-size:16.5px;padding:6px 16px">{rl}</span>'
     f'</div>'
     for ini, nm, rl, c in students
 )}
</div>
<div class="card" style="margin-top:34px;border-left:9px solid #B91C1C;padding:28px 34px">
 <div class="tag red" style="margin-bottom:18px">SUPERVISORS</div>
 <div class="grid" style="grid-template-columns:1fr 1fr;gap:24px">
  {''.join(
      f'<div style="display:flex;align-items:center;gap:22px;background:#FAF7F0;border:1.5px solid #E7DFCF;border-radius:18px;padding:22px 28px">'
      f'<div style="width:74px;height:74px;border-radius:20px;background:#171717;color:#FACC15;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:800;flex-shrink:0">{ini}</div>'
      f'<div class="big" style="font-size:30px">{nm}</div>'
      f'</div>'
      for ini, nm in supervisors
  )}
 </div>
</div>""")

# ===============================================================================================
# SLIDE 03: AGENDA — Presentation Scope + Live Demo Split (dark)
# ===============================================================================================
agenda_items = [
    ("01", "Problem &amp; ML Foundation", "Why raw kW meters fail, 77,098-row chronological split &amp; 4-model benchmark", "#FACC15"),
    ("02", "1. UI / UX Design", "Clear user flow, consistent design, responsiveness, validation &amp; result explanations", "#EF4444"),
    ("03", "2. Deployment &amp; Reliability", "Live Vercel/Render URLs, stable ASP.NET 10 + Python API &amp; reproducible Docker setup", "#FACC15"),
    ("04", "3. Market Readiness", "Value proposition, competitor comparison, business/sustainability &amp; stated limitations", "#4ADE80"),
    ("05", "4. GitHub &amp; Documentation", "Comprehensive README, Clean Architecture code, OpenAPI/User Guide &amp; team commits", "#EF4444"),
    ("DEMO", "Live Product Walkthrough", "Interactive Simulator, Loss &amp; Health Audit, CSV Upload &amp; 7-Day Forecast demonstrated live", "#FACC15"),
]
add("dark", f"""
<div class="kicker"><i></i>AGENDA</div>
<h2>What this <em>presentation covers</em> — plus our <em>live demo.</em></h2>
<div class="grid" style="grid-template-columns:1fr 1fr;margin-top:34px;gap:24px">
 {''.join(
     f'<div class="card" style="padding:26px 28px;display:flex;align-items:center;gap:22px;border-left:7px solid {col};{"background:rgba(250,204,21,.10);border-color:#FACC15" if num=="DEMO" else ""}">'
     f'<div style="min-width:76px;height:68px;padding:0 12px;border-radius:16px;background:{"#FACC15" if num=="DEMO" else "rgba(255,255,255,.07)"};border:1.5px solid {col};color:{"#171717" if num=="DEMO" else col};display:flex;align-items:center;justify-content:center;font-size:{"20px" if num=="DEMO" else "26px"};font-weight:800;flex-shrink:0">{num}</div>'
     f'<div><div class="big" style="font-size:27px">{ttl}</div><div class="lbl" style="font-size:18px;opacity:.80;margin-top:6px">{desc}</div></div>'
     f'</div>'
     for num, ttl, desc, col in agenda_items
 )}
</div>""")

# ===============================================================================================
# SLIDE 04: 01 · PROBLEM & ML FOUNDATION (1/2) — THE PROBLEM & 3 PILLARS (dark)
# ===============================================================================================
add("dark", """
<div class="kicker"><i></i>01 · Problem &amp; Product Scope (1/2)</div>
<h2>Raw solar meters have <em>no expected baseline</em> — hiding real losses inside weather swings</h2>
<div style="margin-top:16px;display:flex;justify-content:center">
 <img src="../assets/solar_problem_split.png" style="width:1680px;height:auto">
</div>
<div class="grid" style="grid-template-columns:repeat(3,1fr);margin-top:20px;gap:20px">
 <div class="card" style="border-top:6px solid #FACC15;padding:18px 24px">
  <div class="tag yel">Capability 1 · Performance Estimation</div>
  <div class="big" style="font-size:25px;margin:6px 0">AC Power Prediction</div>
  <div class="lbl" style="font-size:18px">Estimates expected <code>AC_POWER</code> (kW) from 9 weather &amp; solar-angle features across 4 ML models.</div>
 </div>
 <div class="card" style="border-top:6px solid #EF4444;padding:18px 24px">
  <div class="tag bred">Capability 2 · Loss Diagnostics</div>
  <div class="big" style="font-size:25px;margin:6px 0">Expected vs. Actual Gap</div>
  <div class="lbl" style="font-size:18px">Quantifies loss (kW &amp; %) and Performance Ratio — catching <b>496 daytime 0-kW outages</b> &amp; thermal stress.</div>
 </div>
 <div class="card" style="border-top:6px solid #4ADE80;padding:18px 24px">
  <div class="tag grn">Capability 3 · Future Prediction</div>
  <div class="big" style="font-size:25px;margin:6px 0">1–7 Day Solar Forecast</div>
  <div class="lbl" style="font-size:18px">Converts live hourly meteorological forecasts (Open-Meteo + MET.no) into 24-hour &amp; multi-day kWh schedules.</div>
 </div>
</div>""")

# ===============================================================================================
# SLIDE 05: 01 · PROBLEM & ML FOUNDATION (2/2) — 4-MODEL BENCHMARK SUMMARY (light)
# ===============================================================================================
fam_4 = [
    ("Gradient Boosting ★", "Test MAE 86.50 kW · Winner", True),
    ("Random Forest", "Test MAE 88.77 kW · 100 trees", False),
    ("XGBoost", "Test MAE 90.42 kW · Boosted", False),
    ("Linear Regression", "Test MAE 122.67 kW · Scaled OLS", False),
]
add("light", f"""
<div class="kicker"><i></i>01 · Problem &amp; ML Foundation (2/2) · Model Evaluation</div>
<h2>77,098 chronological daytime readings — <em>Gradient Boosting</em> cuts error by <em>29.5%</em></h2>
<div class="grid" style="grid-template-columns:repeat(4,1fr);margin-top:16px;gap:16px">
 {''.join(
     f'<div class="card" style="padding:14px 20px;border-top:7px solid {"#FACC15" if win else "#B91C1C"};{"background:#171717;color:#FAF7F0" if win else ""}">'
     f'<div class="big" style="font-size:23px">{m}</div>'
     f'<div class="lbl" style="font-size:17px;margin-top:4px;{"color:#FACC15" if win else ""}">{d}</div></div>'
     for m, d, win in fam_4
 )}
</div>
<div style="display:flex;gap:26px;margin-top:18px;align-items:stretch">
 <div style="width:1100px;display:flex;flex-direction:column;justify-content:space-between">
  <img class="shot" src="../assets/chart_model_benchmarks.png" style="width:100%">
  <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:16px;margin-top:14px">
   <div class="card" style="padding:14px 18px"><div class="lbl" style="font-size:18px"><b class="red">Chronological Split:</b> 53,338 Train · 11,968 Val · 11,792 unseen Test rows.</div></div>
   <div class="card" style="padding:14px 18px"><div class="lbl" style="font-size:18px"><b class="red">Zero Overfitting:</b> Train/Val/Test R² = <b>0.7410 / 0.7402 / 0.7394</b>.</div></div>
   <div class="card" style="padding:14px 18px"><div class="lbl" style="font-size:18px"><b class="red">Plant-Agnostic:</b> Hiding inverter IDs exposes the ~26% non-weather loss gap.</div></div>
  </div>
 </div>
 <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between">
  <img class="shot" src="../assets/chart_feature_importance.png" style="width:100%">
  <div class="cap" style="font-size:17.5px"><b>9 leak-free physical inputs:</b> Irradiation drives <b>94.6%</b>, refined by wind cooling, temperatures, clouds &amp; cyclical sun hour.</div>
 </div>
</div>""")

# ===============================================================================================
# SLIDE 06: 1. UI / UX (1/2) — USER FLOW, CONSISTENT DESIGN & RESPONSIVENESS (light)
# ===============================================================================================
ux_pillars_top = [
    ("1 · Clear User Flow", "One-click top pill navigation (Simulator → Loss Audit → Forecast → Benchmarks → Guide). Instant presets let users test scenarios immediately; Sign-In triggers only when uploading custom CSVs."),
    ("2 · Consistent Design System", "Unified Outfit + Plus Jakarta Sans + JetBrains Mono typography, semantic color tokens (Amber = Expected kW, Sky = Station/Forecast, Emerald = Healthy, Rose = Critical), and 1-click Light/Dark theme."),
    ("3 · Usability &amp; Responsiveness", "Fluid CSS auto-fit minmax() grids, wrapping mobile header, horizontally scrollable diagnostic tables, and an animated SolarVisualTwin SVG reacting live to sun hour, clouds &amp; irradiation."),
]
add("light", f"""
<div class="kicker"><i></i>1 · UI / UX (1/2) · Flow, Visual Consistency &amp; Responsiveness</div>
<h2>A clean, zero-friction <em>Angular 22 interface</em> built for instant operator clarity</h2>
<div style="display:flex;gap:30px;margin-top:22px;align-items:stretch">
 <div style="width:1060px;display:flex;flex-direction:column;justify-content:space-between">
  <div style="position:relative">
   <img class="shot" src="../assets/ng_simulator_light.png" style="width:100%;display:block">
   <div style="position:absolute;left:22px;top:-16px;background:#B91C1C;color:#FAF7F0;font-weight:800;font-size:15.5px;padding:6px 15px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.22)">Top Pill Flow + Light/Dark Toggle</div>
   <div style="position:absolute;right:22px;top:-16px;background:#171717;color:#FACC15;font-weight:800;font-size:15.5px;padding:6px 15px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.22)">Live SVG Twin + 4-Model Bars</div>
  </div>
  <div class="card" style="background:#171717;color:#FAF7F0;border:none;padding:16px 24px;margin-top:14px">
   <div class="lbl" style="font-size:18.5px"><b class="yel">Live Demo Preview:</b> Interactive weather sliders, 1-click presets (<i>Clear Noon, Hot Afternoon, Cloudy, Morning</i>), city forecast chips, and dark-mode toggle will be demonstrated live in the browser.</div>
  </div>
 </div>
 <div style="flex:1;display:flex;flex-direction:column;justify-content:space-between;gap:16px">
  {''.join(
      f'<div class="card" style="flex:1;border-left:8px solid #B91C1C;padding:20px 24px;display:flex;flex-direction:column;justify-content:center">'
      f'<div class="big red" style="font-size:25px;margin-bottom:8px">{t}</div>'
      f'<div class="lbl" style="font-size:18.5px">{d}</div>'
      f'</div>'
      for t, d in ux_pillars_top
  )}
 </div>
</div>""")

# ===============================================================================================
# SLIDE 07: 1. UI / UX (2/2) — INPUT VALIDATION, ERROR HANDLING & RESULT EXPLANATIONS (dark)
# ===============================================================================================
problem_json = (
    '<span class="cm">// ASP.NET Core 10 FluentValidation → RFC 7807 ProblemDetails</span>\n'
    'HTTP/1.1 <span class="kr">400 Bad Request</span> · application/problem+json\n'
    '{\n'
    '  "title": <span class="ky">"validation_failed"</span>,\n'
    '  "status": 400,\n'
    '  "detail": "One or more request parameters are out of bounds.",\n'
    '  "errors": {\n'
    '    "weather.irradiation": [<span class="kr">"Range: 0 to 1.5 kW/m²."</span>],\n'
    '    "file": [<span class="kr">"CSV must be &lt;= 20 MB with required columns."</span>]\n'
    '  }\n'
    '}'
)
add("dark", f"""
<div class="kicker"><i></i>1 · UI / UX (2/2) · Validation, Error Handling &amp; Result Explanations</div>
<h2>Guardrailed inputs and <em>plain-English explanations</em> on every ML output</h2>
<div style="display:flex;gap:30px;margin-top:22px;align-items:stretch">
 <div style="width:1020px;display:flex;flex-direction:column;justify-content:space-between">
  <div style="position:relative">
   <img class="shot" src="../assets/ng_loss_validation.png" style="width:100%;display:block">
   <div style="position:absolute;left:22px;top:-16px;background:#EF4444;color:#FAF7F0;font-weight:800;font-size:15.5px;padding:6px 15px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.3)">Inline Field Validation (2.4 &gt; 1.5 kW/m²)</div>
   <div style="position:absolute;right:22px;top:-16px;background:#171717;color:#FACC15;border:1.5px solid #FACC15;font-weight:800;font-size:15.5px;padding:6px 15px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.3)">Plain-English Diagnosis &amp; Action</div>
  </div>
  <div class="card" style="padding:18px 24px;margin-top:14px;border-color:#4ADE80aa">
   <div class="tag grn">User-Facing Explanation of Results (Across All 4 Screens)</div>
   <div class="lbl" style="font-size:18.5px;margin-top:6px">Numbers never appear naked: SolarX translates raw kW &amp; PR into <b>Result Explanations</b> (thermal delta + sun angle), <b>Diagnosis &amp; Recommended Action</b> (fuses/MPPT/cleaning), and labeled <b>Weather Source</b> summaries.</div>
  </div>
 </div>
 <div style="flex:1;display:flex;flex-direction:column;gap:16px">
  <div class="card" style="padding:20px 24px;border-left:7px solid #FACC15">
   <div class="tag yel">Dual-Layer Validation &amp; Resilient Error UX</div>
   <div class="lbl" style="font-size:18.5px;margin-top:8px">
    • <b>Client bounds:</b> Instant inline range checks on Irradiation, Coordinates, Inverters (1–500), and CSV files (<code>.csv</code>, &le; 20 MB).<br>
    • <b>CSV Check Table:</b> Lists accepted/rejected rows with per-issue <b>Fix Hints</b> before processing.<br>
    • <b>Graceful Recovery:</b> 1-click Retry banners, automatic JWT 401 token refresh, and labeled Clear-Sky forecast fallback.
   </div>
  </div>
  {term_box("Backend Contract · Standardized RFC 7807 ProblemDetails", problem_json, "flex:1")}
 </div>
</div>""")

# ===============================================================================================
# SLIDE 08: 2. DEPLOYMENT (1/2) — LIVE WORKING URLS & STABLE BACKEND / API (dark)
# ===============================================================================================
add("dark", """
<div class="kicker"><i></i>2 · Deployment (1/2) · Live Cloud URLs &amp; Stable Backend Architecture</div>
<h2>Live in production across <em>Vercel</em>, <em>Render Docker</em>, and <em>Neon PostgreSQL 16</em></h2>
<div style="margin-top:18px;background:rgba(255,255,255,.04);border:1.5px solid rgba(250,247,240,.16);border-radius:22px;padding:20px 22px">
 <svg viewBox="0 0 1680 290" width="100%" height="290" style="display:block">
  <defs>
   <marker id="hy" markerWidth="11" markerHeight="11" refX="9" refY="5.5" orient="auto"><path d="M0,1 L10,5.5 L0,10 z" fill="#FACC15"/></marker>
   <marker id="hg" markerWidth="11" markerHeight="11" refX="9" refY="5.5" orient="auto"><path d="M0,1 L10,5.5 L0,10 z" fill="#4ADE80"/></marker>
  </defs>
  <rect x="10" y="20" width="340" height="248" rx="18" fill="#1E1E1E" stroke="#FACC15" stroke-width="2.2"/>
  <text x="32" y="54" fill="#FACC15" font-size="15.5" font-weight="800" letter-spacing="1.6">LIVE FRONTEND · VERCEL CDN</text>
  <text x="32" y="90" fill="#FAF7F0" font-size="25" font-weight="800">Angular 22 SPA</text>
  <text x="32" y="122" fill="#4ADE80" font-size="16" font-family="Consolas,monospace" font-weight="700">solarx-ai.vercel.app</text>
  <text x="32" y="156" fill="#D1D5DB" font-size="15.5">• Global HTTPS Edge CDN</text>
  <text x="32" y="182" fill="#D1D5DB" font-size="15.5">• Auto-deploys from GitHub</text>
  <text x="32" y="208" fill="#D1D5DB" font-size="15.5">• SPA rewrites + env injection</text>
  <rect x="32" y="224" width="296" height="30" rx="8" fill="rgba(74,222,128,.14)"/>
  <text x="180" y="244" text-anchor="middle" fill="#4ADE80" font-size="13.5" font-weight="800">● HTTP 200 LIVE</text>

  <line x1="356" y1="124" x2="448" y2="124" stroke="#FACC15" stroke-width="3.2" marker-end="url(#hy)"/>
  <line x1="448" y1="166" x2="356" y2="166" stroke="#4ADE80" stroke-width="2.5" stroke-dasharray="7 5" marker-end="url(#hg)"/>
  <text x="402" y="108" text-anchor="middle" fill="#FACC15" font-size="13" font-weight="800">HTTPS /api/v2</text>
  <text x="402" y="190" text-anchor="middle" fill="#4ADE80" font-size="12.5" font-weight="700">Bearer JWT + CORS</text>

  <rect x="456" y="8" width="810" height="272" rx="22" fill="rgba(185,28,28,.16)" stroke="#EF4444" stroke-width="2.4" stroke-dasharray="10 6"/>
  <text x="480" y="36" fill="#FCA5A5" font-size="14.5" font-weight="800" letter-spacing="1.5">RENDER CLOUD CONTAINER · SOLARX-AI.ONRENDER.COM (~294 MB / 512 MB RAM)</text>

  <rect x="476" y="52" width="430" height="210" rx="16" fill="#181818" stroke="#EF4444" stroke-width="2"/>
  <text x="498" y="84" fill="#EF4444" font-size="15" font-weight="800">ASP.NET CORE 10 PUBLIC GATEWAY (:$PORT)</text>
  <text x="498" y="114" fill="#FAF7F0" font-size="21" font-weight="800">43 Versioned Endpoints</text>
  <text x="498" y="144" fill="#D1D5DB" font-size="15.5">• Clean Architecture + Rate Limiting</text>
  <text x="498" y="170" fill="#D1D5DB" font-size="15.5">• Async Background CSV Worker Queue</text>
  <text x="498" y="196" fill="#D1D5DB" font-size="15.5">• Live OpenAPI Docs at /scalar/v1</text>
  <text x="498" y="234" fill="#4ADE80" font-size="14.5" font-family="Consolas,monospace" font-weight="700">● /health/ready verifies DB + AI</text>

  <line x1="912" y1="146" x2="978" y2="146" stroke="#FACC15" stroke-width="3" marker-end="url(#hy)"/>
  <text x="945" y="130" text-anchor="middle" fill="#FACC15" font-size="12.5" font-weight="800">private</text>
  <text x="945" y="168" text-anchor="middle" fill="#9CA3AF" font-size="12" font-family="Consolas,monospace">127.0.0.1:8001</text>

  <rect x="984" y="52" width="262" height="210" rx="16" fill="#181818" stroke="#FACC15" stroke-width="2"/>
  <text x="1004" y="84" fill="#FACC15" font-size="14.5" font-weight="800">PYTHON 3.13 SIDECAR</text>
  <text x="1004" y="114" fill="#FAF7F0" font-size="21" font-weight="800">FastAPI ML Service</text>
  <text x="1004" y="144" fill="#D1D5DB" font-size="15">• 4 Frozen .joblib Models</text>
  <text x="1004" y="170" fill="#D1D5DB" font-size="15">• 178.7 MB RSS Footprint</text>
  <text x="1004" y="196" fill="#D1D5DB" font-size="15">• 5,000-row Batch Scoring</text>
  <text x="1004" y="234" fill="#FACC15" font-size="14" font-family="Consolas,monospace" font-weight="700">Zero Public Exposure</text>

  <line x1="1272" y1="95" x2="1348" y2="95" stroke="#4ADE80" stroke-width="3" marker-end="url(#hg)"/>
  <line x1="1272" y1="205" x2="1348" y2="205" stroke="#FACC15" stroke-width="3" marker-end="url(#hy)"/>

  <rect x="1356" y="22" width="314" height="114" rx="16" fill="#1E1E1E" stroke="#4ADE80" stroke-width="2"/>
  <text x="1376" y="54" fill="#4ADE80" font-size="13.5" font-weight="800">MANAGED DB · AWS US-EAST-2</text>
  <text x="1378" y="84" fill="#FAF7F0" font-size="21" font-weight="800">Neon PostgreSQL 16</text>
  <text x="1378" y="112" fill="#D1D5DB" font-size="14.5">TLS SSL · 13 Auto-Applied Migrations</text>

  <rect x="1356" y="152" width="314" height="114" rx="16" fill="#1E1E1E" stroke="#FACC15" stroke-width="2"/>
  <text x="1378" y="184" fill="#FACC15" font-size="14.5" font-weight="800">3-TIER WEATHER FAILOVER</text>
  <text x="1378" y="214" fill="#FAF7F0" font-size="21" font-weight="800">Open-Meteo → MET.no</text>
  <text x="1378" y="242" fill="#D1D5DB" font-size="14.5">5s fast timeout + Clear-Sky backup</text>
 </svg>
</div>
<div class="grid" style="grid-template-columns:repeat(3,1fr);margin-top:20px;gap:18px">
 <div class="card" style="padding:18px 24px;border-left:6px solid #4ADE80"><div class="tag grn">Live Web &amp; API URLs</div><div class="lbl" style="font-size:18px;margin-top:6px"><code>solarx-ai.vercel.app</code> (UI) &amp; <code>solarx-ai.onrender.com/scalar/v1</code> (API &amp; Interactive Docs).</div></div>
 <div class="card" style="padding:18px 24px;border-left:6px solid #EF4444"><div class="tag bred">Backend Stability Guarantees</div><div class="lbl" style="font-size:18px;margin-top:6px">Workstation GC + <code>OPENBLAS_NUM_THREADS=1</code> prevent OOM crashes; rate-limit filters guard public routes.</div></div>
 <div class="card" style="padding:18px 24px;border-left:6px solid #FACC15"><div class="tag yel">Zero Weather Single-Point Failure</div><div class="lbl" style="font-size:18px;margin-top:6px">If shared cloud IPs hit Open-Meteo HTTP 429, forecasts fail over seamlessly to <b>MET Norway</b> or Clear-Sky.</div></div>
</div>""")

# ===============================================================================================
# SLIDE 09: 2. DEPLOYMENT (2/2) — REPRODUCIBLE SETUP (DOCKER, REQUIREMENTS, SCRIPTS) (light)
# ===============================================================================================
docker_log = (
    '<span class="cm"># Dockerfile (Multi-Stage Reproducible Build)</span>\n'
    '<span class="ky">FROM</span> mcr.microsoft.com/dotnet/sdk:10.0 <span class="ky">AS</span> build\n'
    'RUN dotnet publish src/SolarX.Api -c Release -o /out/api\n\n'
    '<span class="ky">FROM</span> python:3.13-slim <span class="ky">AS</span> runtime\n'
    'ENV OPENBLAS_NUM_THREADS=1 DOTNET_gcServer=0\n'
    'COPY ai-service/requirements.txt .\n'
    'RUN pip install --no-cache-dir -r requirements.txt\n'
    'COPY --from=build /out/api /app/api\n'
    'COPY models/*.joblib /app/models/\n'
    'ENTRYPOINT [<span class="ok">"/app/docker-entrypoint.sh"</span>]'
)
repro_log = (
    '<span class="cm"># Pinned Versions Across Every Stack Layer</span>\n'
    '<span class="ok">✔ global.json</span>              → .NET SDK 10.0.403\n'
    '<span class="ok">✔ ai-service/requirements.txt</span> → FastAPI, sklearn, xgboost, joblib\n'
    '<span class="ok">✔ frontend-ng/package-lock.json</span> → Locked Angular 22 dependency tree\n'
    '<span class="ok">✔ SOLARX_AUTO_MIGRATE=true</span>  → Auto-applies 13 EF Core migrations\n\n'
    '<span class="cm"># 1-Command Local Dev Startup (Windows / Cross-Platform)</span>\n'
    '$ .\\start_local.ps1          <span class="cm"># Starts Python :8001 + .NET :8000 + UI</span>\n'
    '$ dotnet test SolarX.slnx    <span class="cm"># Runs Domain, App &amp; Integration suites</span>'
)
add("light", f"""
<div class="kicker"><i></i>2 · Deployment (2/2) · Reproducible Setup &amp; Environment Parity</div>
<h2>Deterministic builds via <em>Multi-Stage Docker</em>, pinned manifests &amp; 1-click scripts</h2>
<div class="flow" style="margin-top:22px">
 <div class="card" style="flex:1;padding:18px 22px;border-top:7px solid #B91C1C"><div class="tag red">Stage 1 · SDK Pin</div><div class="big" style="font-size:24px;margin:6px 0">global.json &amp; Locks</div><div class="lbl" style="font-size:17.5px">Exact .NET 10, pip &amp; npm versions locked</div></div>
 <div class="arrow">›</div>
 <div class="card" style="flex:1;padding:18px 22px;border-top:7px solid #EF4444"><div class="tag red">Stage 2 · Docker Build</div><div class="big" style="font-size:24px;margin:6px 0">.NET + Python Slim</div><div class="lbl" style="font-size:17.5px">Compiles API + bundles 4 .joblib models</div></div>
 <div class="arrow">›</div>
 <div class="card" style="flex:1;padding:18px 22px;border-top:7px solid #D97706"><div class="tag red">Stage 3 · DB Schema</div><div class="big" style="font-size:24px;margin:6px 0">EF Auto-Migrate</div><div class="lbl" style="font-size:17.5px">Bootstraps fresh PostgreSQL on startup</div></div>
 <div class="arrow">›</div>
 <div class="card" style="flex:1;padding:18px 22px;border-top:7px solid #171717"><div class="tag red">Stage 4 · Health Gate</div><div class="big" style="font-size:24px;margin:6px 0">/health/ready 200</div><div class="lbl" style="font-size:17.5px">Verifies AI sidecar before serving traffic</div></div>
</div>
<div class="grid" style="grid-template-columns:1fr 1.05fr;margin-top:22px;gap:24px">
 {term_box("Dockerfile · Single-Container Production Runtime", docker_log)}
 {term_box("Reproducibility Manifests & Local Execution", repro_log)}
</div>""")

# ===============================================================================================
# SLIDE 10: 3. MARKET READINESS (1/3) — VALUE PROPOSITION & COMPETITOR COMPARISON (light)
# ===============================================================================================
comp_rows = [
    ("Zero Extra Hardware CAPEX", "✔ Yes ($0 SaaS)", "✔ Yes (Desktop)", "✔ Yes", "✕ No ($10k+ Sensors)"),
    ("Live Operational Loss Detection", "✔ Per-Reading &amp; Fleet", "✕ Pre-Build Design Only", "✕ Raw kW Only", "✔ Reference Cell"),
    ("Multi-Model ML Baseline", "✔ 4 Models Live", "✕ Static Physics", "✕ None", "✕ Single Formula"),
    ("Separates Outages vs. Thermal Loss", "✔ Automated Policy", "✕ No", "△ Basic Alarms", "△ Manual Review"),
    ("1–7 Day Live Weather Forecast", "✔ Open-Meteo + Backup", "✕ Historical TMY Only", "△ Paid Add-On", "✕ Local Nowcast"),
    ("Onboarding Time on Existing Plant", "&lt; 10 Minutes (CSV)", "Hours (3D CAD Setup)", "Vendor-Locked", "Weeks (Install)"),
]
add("light", f"""
<div class="kicker"><i></i>3 · Market Readiness (1/3) · Value Proposition &amp; Competitor Comparison</div>
<h2><em>$0-hardware</em> ML diagnostics bridging offline simulators and raw inverter portals</h2>
<div class="grid" style="grid-template-columns:repeat(4,1fr);margin-top:18px;gap:16px">
 <div class="card" style="padding:16px 20px;border-top:7px solid #B91C1C"><div class="big red" style="font-size:23px">$0 Hardware CAPEX</div><div class="lbl" style="font-size:17px;margin-top:6px">Uses standard inverter logs + free weather APIs — no $10k pyranometer stations.</div></div>
 <div class="card" style="padding:16px 20px;border-top:7px solid #EF4444"><div class="big red" style="font-size:23px">Weather-Normalized</div><div class="lbl" style="font-size:17px;margin-top:6px">Stops false alarms on cloudy days while exposing 19–32% sunny-day deficits.</div></div>
 <div class="card" style="padding:16px 20px;border-top:7px solid #D97706"><div class="big" style="font-size:23px;color:#D97706">Root-Cause Triage</div><div class="lbl" style="font-size:17px;margin-top:6px">Separates 0-kW breaker trips (496 caught) from +24 °C thermal derating.</div></div>
 <div class="card" style="padding:16px 20px;border-top:7px solid #171717"><div class="big" style="font-size:23px">7-Day Grid Planning</div><div class="lbl" style="font-size:17px;margin-top:6px">Projects hourly &amp; daily kWh for any GPS location with 3-tier weather failover.</div></div>
</div>
<div style="display:flex;gap:26px;margin-top:20px;align-items:stretch">
 <div class="card" style="width:590px;padding:18px 22px;display:flex;flex-direction:column;justify-content:space-between">
  <div class="tag red">2×2 Market Positioning</div>
  <svg viewBox="0 0 560 340" width="100%" height="325">
   <rect x="42" y="16" width="495" height="285" rx="14" fill="#FAF7F0" stroke="#D6CDBA" stroke-width="1.5"/>
   <rect x="289" y="16" width="248" height="142" rx="12" fill="rgba(250,204,21,.24)" stroke="#FACC15" stroke-width="2"/>
   <line x1="289" y1="16" x2="289" y2="301" stroke="#171717" stroke-width="1.8" stroke-dasharray="6 5"/>
   <line x1="42" y1="158" x2="537" y2="158" stroke="#171717" stroke-width="1.8" stroke-dasharray="6 5"/>
   <text x="289" y="328" text-anchor="middle" fill="#171717" font-size="13.5" font-weight="800">HIGH HARDWARE / SETUP COST  ←────→  $0 SOFTWARE-ONLY</text>
   <text x="18" y="158" text-anchor="middle" fill="#B91C1C" font-size="13" font-weight="800" transform="rotate(-90 18 158)">RAW / STATIC  ←───→  LIVE ML</text>
   <circle cx="145" cy="80" r="12" fill="#64748B"/><text x="145" y="108" text-anchor="middle" fill="#171717" font-size="14" font-weight="800">Weather Stations</text>
   <circle cx="155" cy="230" r="12" fill="#94A3B8"/><text x="155" y="258" text-anchor="middle" fill="#171717" font-size="14" font-weight="800">PVsyst / SAM</text>
   <circle cx="410" cy="235" r="12" fill="#94A3B8"/><text x="410" y="263" text-anchor="middle" fill="#171717" font-size="14" font-weight="800">Inverter OEM Portals</text>
   <circle cx="425" cy="74" r="22" fill="#B91C1C" stroke="#FACC15" stroke-width="3.5"/>
   <text x="425" y="80" text-anchor="middle" fill="#FAF7F0" font-size="15" font-weight="800">★</text>
   <text x="425" y="116" text-anchor="middle" fill="#B91C1C" font-size="18" font-weight="800">SolarX Platform</text>
  </svg>
 </div>
 <div class="card" style="flex:1;padding:20px 24px">
  <div class="tag red" style="margin-bottom:8px">Competitor Comparison Matrix</div>
  <table style="width:100%;border-collapse:collapse;font-size:16.5px">
   <thead>
    <tr style="border-bottom:2.5px solid #171717;text-align:left">
     <th style="padding:10px 8px">Capability</th>
     <th style="padding:10px 10px;background:#171717;color:#FACC15;border-radius:10px 10px 0 0">SolarX ★</th>
     <th style="padding:10px 8px">PVsyst / SAM</th>
     <th style="padding:10px 8px">OEM Portals</th>
     <th style="padding:10px 8px">Hardware Sensors</th>
    </tr>
   </thead>
   <tbody>
    {''.join(
        f'<tr style="border-bottom:1px solid #E7DFCF;font-weight:600">'
        f'<td style="padding:11px 8px;font-weight:800">{cap}</td>'
        f'<td style="padding:11px 10px;background:#171717;color:#4ADE80;font-weight:800">{sx}</td>'
        f'<td style="padding:11px 8px;color:#444">{op}</td>'
        f'<td style="padding:11px 8px;color:#444">{oe}</td>'
        f'<td style="padding:11px 8px;color:#666">{fx}</td>'
        f'</tr>'
        for cap, sx, op, oe, fx in comp_rows
    )}
   </tbody>
  </table>
 </div>
</div>""")

# ===============================================================================================
# SLIDE 11: 3. MARKET READINESS (2/3) — BUSINESS MODEL & SUSTAINABILITY IDEA (dark)
# ===============================================================================================
add("dark", """
<div class="kicker"><i></i>3 · Market Readiness (2/3) · Business Model &amp; Sustainability Impact</div>
<h2>Scalable <em>per-MW B2B SaaS</em> paired with measurable <em>clean-energy sustainability</em></h2>
<div style="display:flex;gap:28px;margin-top:22px;align-items:stretch">
 <div style="flex:1.08;display:flex;flex-direction:column;gap:16px">
  <div class="card" style="padding:22px 26px;border-top:7px solid #FACC15">
   <div class="tag yel">Target Customers &amp; B2B SaaS Tiers</div>
   <div class="lbl" style="font-size:18.5px;margin-top:8px">Built for <b>C&amp;I Factory Rooftops</b> (0.5–10 MW), <b>Multi-Site Solar O&amp;M Contractors</b>, and <b>Utility PV Parks</b> (Benban / MENA):</div>
   <div class="grid" style="grid-template-columns:repeat(3,1fr);margin-top:16px;gap:14px">
    <div style="background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14);border-radius:16px;padding:16px">
     <div class="tag mut" style="font-size:13.5px">Starter · C&amp;I</div>
     <div class="big" style="font-size:28px;margin:6px 0">$49<span style="font-size:15px">/MW/mo</span></div>
     <div style="font-size:15.5px;color:#D1D5DB">Up to 25 inverters · Simulator, Audit &amp; Forecast</div>
    </div>
    <div style="background:rgba(250,204,21,.13);border:2px solid #FACC15;border-radius:16px;padding:16px">
     <div class="tag yel" style="font-size:13.5px">Fleet Pro ★</div>
     <div class="big yel" style="font-size:28px;margin:6px 0">$35<span style="font-size:15px">/MW/mo</span></div>
     <div style="font-size:15.5px;color:#FAF7F0">Multi-plant workspaces · up to 250 inverters</div>
    </div>
    <div style="background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14);border-radius:16px;padding:16px">
     <div class="tag mut" style="font-size:13.5px">Utility SLA</div>
     <div class="big" style="font-size:26px;margin:6px 0">Custom</div>
     <div style="font-size:15.5px;color:#D1D5DB">Unlimited fleet · API / SCADA &amp; site calibration</div>
    </div>
   </div>
  </div>
  <div class="card" style="flex:1;border-color:#4ADE80aa;background:rgba(74,222,128,.08);padding:20px 26px;display:flex;align-items:center;gap:22px">
   <div class="big grn" style="font-size:52px;flex-shrink:0">&gt; 6× ROI</div>
   <div class="lbl" style="font-size:18.5px">On a <b>5 MW</b> commercial plant (~8,500 MWh/yr), recovering just <b>3% lost yield</b> (~255 MWh ≈ $12,000+/yr) pays back a $2,100/yr subscription over <b>6× annually</b>.</div>
  </div>
 </div>

 <div style="flex:0.95;display:flex;flex-direction:column;gap:16px">
  <div class="card" style="flex:1;border-top:7px solid #4ADE80;padding:22px 26px;display:flex;flex-direction:column;justify-content:space-between">
   <div>
    <div class="tag grn">Sustainability &amp; Climate Impact (UN SDG 7 · 9 · 13)</div>
    <div class="big" style="font-size:29px;margin:8px 0 14px">More Clean MWh, Less Waste</div>
   </div>
   <div class="grid" style="gap:14px">
    <div style="background:rgba(255,255,255,.05);border-left:5px solid #FACC15;border-radius:12px;padding:14px 18px">
     <div style="font-size:19px;font-weight:800;color:#FACC15">SDG 7 · Zero-Footprint Yield Recovery</div>
     <div style="font-size:16.5px;color:#D1D5DB;margin-top:4px">Harvests 8–25% lost clean MWh from silicon already installed — zero new land or manufacturing carbon (~0.45 tCO₂ avoided / MWh).</div>
    </div>
    <div style="background:rgba(255,255,255,.05);border-left:5px solid #4ADE80;border-radius:12px;padding:14px 18px">
     <div style="font-size:19px;font-weight:800;color:#4ADE80">SDG 9 &amp; 12 · Smarter O&amp;M &amp; Grid Dispatch</div>
     <div style="font-size:16.5px;color:#D1D5DB;margin-top:4px">7-day solar forecasting improves grid integration while condition-based diagnostics prevent wasted desert washing water &amp; truck fuel.</div>
    </div>
    <div style="background:rgba(255,255,255,.05);border-left:5px solid #EF4444;border-radius:12px;padding:14px 18px">
     <div style="font-size:19px;font-weight:800;color:#FCA5A5">SDG 13 · 25-Year PV Asset Longevity</div>
     <div style="font-size:16.5px;color:#D1D5DB;margin-top:4px">Early +24 °C thermal buildup &amp; string fault alerts prevent hot-spot cell degradation and premature module e-waste.</div>
    </div>
   </div>
  </div>
 </div>
</div>""")

# ===============================================================================================
# SLIDE 12: 3. MARKET READINESS (3/3) — CLEARLY STATED LIMITATIONS & NEXT STEPS (light)
# ===============================================================================================
lims = [
    ("34-Day Reference Training Window", "Models trained on 77,098 daytime rows (May 15 – Jun 17, 2020); full winter/summer seasonal shifts require 12-month multi-season calibration."),
    ("Unnormalized Nameplate Capacity Scale", "Excluding PLANT_ID prevents fault memorization (R² ≈ 0.74), so new plants with different inverter kWp sizes require nameplate capacity scaling."),
    ("Residual-Based Loss Attribution", "Separates standby, 0-kW trips, +24 °C heat buildup, and PR deficits, but physical hardware sub-causes still require on-site technician verification."),
    ("Batch CSV Ingestion (20 MB Cap)", "Fleet audits currently process uploaded CSV files asynchronously rather than live 1-minute Modbus / MQTT SCADA telemetry streams."),
    ("Free-Tier Cloud Container Cold Start", "Combined ASP.NET 10 + Python sidecar runs inside Render's 512 MB free tier (~294 MB RSS), incurring wake-up latency after idle periods."),
]
next_steps = [
    ("01 · 12-Month MENA Calibration", "Train across full annual seasonal &amp; desert dust cycles on Egyptian solar parks."),
    ("02 · Specific Yield (kW / kWp)", "Normalize target by nameplate kWp, tilt &amp; azimuth for zero-shot multi-site transfer."),
    ("03 · Live SCADA / MQTT Stream", "Connect inverter vendor APIs &amp; Modbus TCP for real-time continuous monitoring."),
    ("04 · Drift Monitoring &amp; P10/P90", "Add probabilistic forecast intervals and automated MLOps drift retraining."),
]
add("light", f"""
<div class="kicker"><i></i>3 · Market Readiness (3/3) · Clearly Stated Limitations &amp; Roadmap</div>
<h2>Honest <em>engineering boundaries</em> today — and a clear path to commercial scale</h2>
<div style="display:flex;gap:30px;margin-top:22px;align-items:stretch">
 <div class="card" style="flex:1.22;border-left:9px solid #B91C1C;padding:22px 28px;display:flex;flex-direction:column;justify-content:space-between">
  <div class="tag red" style="margin-bottom:6px">Clearly Stated Current Limitations</div>
  {''.join(
      f'<div style="padding:11px 0;border-bottom:1px solid #EDE5D4">'
      f'<div style="font-size:20px;font-weight:800;color:#171717"><span class="red" style="margin-right:8px">•</span>{t}</div>'
      f'<div style="font-size:17.2px;font-weight:600;color:#444;margin-top:3px;padding-left:20px">{d}</div>'
      f'</div>'
      for t, d in lims
  )}
 </div>
 <div class="card" style="flex:0.88;background:#171717;color:#FAF7F0;border:none;padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between">
  <div>
   <div class="tag yel">Commercialization Roadmap</div>
   <div class="big" style="font-size:31px;margin:8px 0 14px">Next Engineering Steps</div>
  </div>
  <div class="grid" style="gap:14px">
   {''.join(
       f'<div style="background:rgba(255,255,255,.06);border:1.5px solid rgba(250,204,21,.28);border-radius:14px;padding:14px 18px">'
       f'<div style="font-size:18.5px;font-weight:800;color:#FACC15">→ {gt}</div>'
       f'<div style="font-size:16.5px;color:#D1D5DB;margin-top:4px;line-height:1.35">{gd}</div>'
       f'</div>'
       for gt, gd in next_steps
   )}
  </div>
 </div>
</div>""")

# ===============================================================================================
# SLIDE 13: 4. GITHUB AND DOCUMENTATION (dark)
# ===============================================================================================
repo_tree_log = (
    '<span class="ky">github.com/blurz17/solarx-ai</span>  <span class="ok">(150+ Team Commits)</span>\n'
    '├── <span class="ky">README.md</span>              <span class="cm"># Setup, Docker, screenshots &amp; API guide</span>\n'
    '├── <span class="ky">Dockerfile</span>             <span class="cm"># Multi-stage .NET 10 + Python 3.13 build</span>\n'
    '├── <span class="ky">src/</span>                   <span class="cm"># Clean Architecture (.NET 10)</span>\n'
    '│   ├── SolarX.Domain/     <span class="cm"># Pure policies (Loss, Health, Weather)</span>\n'
    '│   ├── SolarX.Application/<span class="cm"># Use-case handlers &amp; FluentValidation</span>\n'
    '│   ├── SolarX.Infrastructure/ <span class="cm"># EF Core Neon DB, Open-Meteo, MET.no</span>\n'
    '│   └── SolarX.Api/        <span class="cm"># /api/v2 controllers, JWT &amp; Scalar</span>\n'
    '├── <span class="ky">tests/</span>                 <span class="cm"># Domain, Application &amp; Integration tests</span>\n'
    '├── <span class="ky">ai-service/</span>            <span class="cm"># Private FastAPI ML inference sidecar</span>\n'
    '├── <span class="ky">frontend-ng/</span>           <span class="cm"># Angular 22 standalone signals web app</span>\n'
    '├── <span class="ky">notebooks/01..05</span>       <span class="cm"># Reproducible EDA, ablation &amp; training</span>\n'
    '└── <span class="ky">docs/</span>                  <span class="cm"># USER_GUIDE.md, architecture &amp; openapi.yaml</span>'
)
gh_cards = [
    ("1 · Complete README.md", "Covers live cloud links, system architecture, ML benchmark table, 1-click &amp; manual local startup, Docker commands, API JSON examples, and UI screenshots.", "#FACC15"),
    ("2 · Clean, Readable Codebase", "Strict .NET 10 Clean Architecture (Domain has zero external dependencies) + modular Angular 22 standalone signals components + automated xUnit &amp; Vitest suites.", "#4ADE80"),
    ("3 · Rich Project Documentation", "End-user operator manual (docs/USER_GUIDE.md), 8 architecture phase specs, static OpenAPI contract (docs/api/openapi.yaml), and live Scalar UI (/scalar/v1).", "#EF4444"),
    ("4 · Active Multi-Member Git Flow", "150+ structured commits across feature &amp; integration branches (backend migration, domain policies, Angular UI, cloud deployment) with contributions across the team.", "#FACC15"),
]
add("dark", f"""
<div class="kicker"><i></i>4 · GitHub and Documentation</div>
<h2>Clean Architecture repository, <em>complete docs</em>, and <em>150+ collaborative commits</em></h2>
<div style="display:flex;gap:30px;margin-top:22px;align-items:stretch">
 <div style="width:820px;display:flex;flex-direction:column">
  {term_box("Repository Structure · github.com/blurz17/solarx-ai", repo_tree_log, "flex:1")}
 </div>
 <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:18px">
  {''.join(
      f'<div class="card" style="border-top:7px solid {c};padding:22px 24px;display:flex;flex-direction:column;justify-content:center">'
      f'<div class="tag" style="color:{c}">{t}</div>'
      f'<div class="lbl" style="font-size:18.8px;margin-top:10px">{d}</div>'
      f'</div>'
      for t, d, c in gh_cards
  )}
 </div>
</div>""")

# ===============================================================================================
# SLIDE 14: CLOSING — Clean "Thank You" (dark, zero DEPI)
# ===============================================================================================
add("dark", """
<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
 <div class="kicker" style="justify-content:center;margin-bottom:24px"><i></i>SolarX<i></i></div>
 <h1 style="font-size:138px;letter-spacing:-.03em">Thank <em>You</em></h1>
</div>""", foot=False)

# ---- Write HTML slides, Render 14 PNGs via Headless Chrome, Package PPTX & PDF ----------------
for i, h in enumerate(slides, 1):
    with open(os.path.join(SLIDES, f"slide_{i:02d}.html"), "w", encoding="utf-8") as f:
        f.write(h)


async def render():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            headless=True,
            args=["--disable-gpu", "--disable-dev-shm-usage"],
        )
        pg = await b.new_page(viewport={"width": 1920, "height": 1080})
        for i in range(1, len(slides) + 1):
            p_html = os.path.join(SLIDES, f"slide_{i:02d}.html").replace("\\", "/")
            await pg.goto("file:///" + p_html, wait_until="load")
            await pg.evaluate("document.fonts.ready")
            await pg.evaluate("""async () => {
                for (const img of Array.from(document.images)) {
                    if (!img.complete) {
                        await new Promise(r => { img.onload = r; img.onerror = r; });
                    }
                    try { await img.decode(); } catch (e) {}
                }
            }""")
            await pg.wait_for_timeout(320)
            await pg.screenshot(path=os.path.join(SLIDES, f"slide_{i:02d}.png"))
            print(f"Rendered slide_{i:02d}.png")
        await b.close()


asyncio.run(render())

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(12192000), Emu(6858000)
imgs = []
for i in range(1, len(slides) + 1):
    p_png = os.path.join(SLIDES, f"slide_{i:02d}.png")
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.shapes.add_picture(p_png, 0, 0, prs.slide_width, prs.slide_height)
    imgs.append(Image.open(p_png).convert("RGB"))

pptx_path = os.path.join(PRES, "SolarX_Presentation.pptx")
pdf_path = os.path.join(PRES, "SolarX_Presentation.pdf")
prs.save(pptx_path)
imgs[0].save(pdf_path, save_all=True, append_images=imgs[1:], resolution=150)
print(f"SUCCESS: Built {len(slides)} slides -> {pptx_path} & {pdf_path}")
