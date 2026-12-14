"""Build the 11-slide SolarX Machine Learning Project Proposal (PDF + PPTX)
matching the exact clean visual layout of the original proposal template while
reflecting the current SolarX architecture and README (AC Power Prediction,
Loss & Health Diagnostics, and 1-7 Day Live Weather Forecasting).
"""
import os
from PIL import Image
from pptx import Presentation
from pptx.util import Inches
from playwright.sync_api import sync_playwright

PROP_DIR = r"e:\MY-PROJECTS\solar panel\docs\proposal"
SLIDES_DIR = os.path.join(PROP_DIR, "slides")
os.makedirs(SLIDES_DIR, exist_ok=True)

CSS = r"""
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1920px;
  height: 1080px;
  overflow: hidden;
  font-family: 'Poppins', 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
}
.slide {
  width: 1920px;
  height: 1080px;
  position: relative;
  padding: 84px 110px 68px;
  display: flex;
  flex-direction: column;
}
.slide.cream {
  background: #FAF8F3;
  color: #0F2137;
}
.slide.navy {
  background: radial-gradient(circle at 96% 96%, #1B4E4B 0%, #102A49 42%, #0B1930 100%);
  color: #FFFFFF;
}
.kicker {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: #D97706;
  margin-bottom: 12px;
}
h1.hero {
  font-size: 92px;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.08;
  color: #FFFFFF;
}
h2.title {
  font-size: 52px;
  font-weight: 800;
  line-height: 1.18;
  letter-spacing: -0.015em;
  color: #0E2038;
}
.bar {
  width: 104px;
  height: 7px;
  border-radius: 4px;
  background: #F59E0B;
  margin-top: 20px;
  margin-bottom: 34px;
}
.page-num {
  position: absolute;
  right: 72px;
  bottom: 42px;
  font-size: 21px;
  font-weight: 500;
  color: #7C8798;
}
.callout-warm {
  background: #FBF1E3;
  border-left: 8px solid #F59E0B;
  border-radius: 14px;
  padding: 26px 32px;
  font-size: 26px;
  line-height: 1.48;
  color: #1F2937;
}
.card-white {
  background: #FFFFFF;
  border: 1.5px solid #E6E2D8;
  border-radius: 20px;
  box-shadow: 0 6px 24px rgba(15, 33, 55, 0.04);
}
.card-top-amber {
  border-top: 8px solid #F59E0B;
}
.card-top-blue {
  border-top: 8px solid #0EA5E9;
}
.card-navy {
  background: #0B1F3A;
  color: #FFFFFF;
  border-radius: 22px;
}
.num-badge {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #F59E0B;
  color: #FFFFFF;
  font-size: 26px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.num-badge.blue {
  background: #0EA5E9;
}
.team-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 13px 28px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.10);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #F8FAFC;
  font-size: 22px;
  font-weight: 500;
}
"""

SUN_SVG = """
<svg width="108" height="108" viewBox="0 0 108 108" fill="none">
  <circle cx="54" cy="54" r="22" fill="#F59E0B"/>
  <g stroke="#F59E0B" stroke-width="6.5" stroke-linecap="round">
    <line x1="54" y1="10" x2="54" y2="21"/>
    <line x1="54" y1="87" x2="54" y2="98"/>
    <line x1="10" y1="54" x2="21" y2="54"/>
    <line x1="87" y1="54" x2="98" y2="54"/>
    <line x1="22.9" y1="22.9" x2="30.7" y2="30.7"/>
    <line x1="77.3" y1="77.3" x2="85.1" y2="85.1"/>
    <line x1="85.1" y1="22.9" x2="77.3" y2="30.7"/>
    <line x1="30.7" y1="77.3" x2="22.9" y2="85.1"/>
  </g>
</svg>
"""

slides_html = []

def add_slide(theme: str, inner: str, page_no: int | None = None):
    pg = f'<div class="page-num">{page_no}</div>' if page_no else ""
    slides_html.append(f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>{CSS}</style></head>
<body><div class="slide {theme}">{inner}{pg}</div></body></html>""")

# ==============================================================================
# SLIDE 1: COVER (Navy gradient)
# ==============================================================================
add_slide("navy", f"""
<div style="display:flex;align-items:center;justify-content:space-between;height:100%;gap:70px">
  <div style="flex:1.12;display:flex;flex-direction:column;justify-content:center">
    <div style="margin-bottom:26px">{SUN_SVG}</div>
    <h1 class="hero">SolarX</h1>
    <p style="font-size:33px;line-height:1.42;color:#CBD5E1;margin-top:22px;max-width:860px;font-weight:400">
      Estimating expected solar AC power, diagnosing hidden plant losses, and forecasting 7-day generation
    </p>
    <div style="margin-top:38px">
      <span style="display:inline-block;padding:14px 36px;border-radius:999px;border:2px solid #F59E0B;color:#FBBF24;font-size:23px;font-weight:500">
        Machine Learning Project Proposal
      </span>
    </div>
    <div style="margin-top:54px">
      <div style="font-size:18px;font-weight:700;letter-spacing:0.18em;color:#F59E0B;margin-bottom:18px">TEAM MEMBERS</div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;max-width:860px">
        <span class="team-pill">Ahmed Abdelrahman</span>
        <span class="team-pill">Yousef Sarhan</span>
        <span class="team-pill">Mai Ebrahim</span>
        <span class="team-pill">Abdallah Ghazal</span>
        <span class="team-pill">Yousef Mustafa</span>
      </div>
    </div>
  </div>

  <div style="flex:0.88;display:flex;flex-direction:column;align-items:center;justify-content:center">
    <svg width="690" height="430" viewBox="0 0 690 430" fill="none">
      <!-- Solar panel frame -->
      <rect x="85" y="55" width="520" height="250" rx="18" fill="#E2E8F0"/>
      <g fill="#1E40AF">
        <rect x="103" y="73" width="90" height="66" rx="7"/>
        <rect x="201" y="73" width="90" height="66" rx="7"/>
        <rect x="299" y="73" width="90" height="66" rx="7"/>
        <rect x="397" y="73" width="90" height="66" rx="7"/>
        <rect x="495" y="73" width="92" height="66" rx="7"/>

        <rect x="103" y="147" width="90" height="66" rx="7"/>
        <rect x="201" y="147" width="90" height="66" rx="7"/>
        <rect x="299" y="147" width="90" height="66" rx="7"/>
        <rect x="397" y="147" width="90" height="66" rx="7" fill="#B45309"/>
        <rect x="495" y="147" width="92" height="66" rx="7" fill="#B45309"/>

        <rect x="103" y="221" width="90" height="66" rx="7"/>
        <rect x="201" y="221" width="90" height="66" rx="7"/>
        <rect x="299" y="221" width="90" height="66" rx="7"/>
        <rect x="397" y="221" width="90" height="66" rx="7" fill="#991B1B"/>
        <rect x="495" y="221" width="92" height="66" rx="7" fill="#991B1B"/>
      </g>
      <!-- Stand -->
      <rect x="327" y="305" width="36" height="36" rx="4" fill="#94A3B8"/>
      <!-- Live comparison HUD -->
      <rect x="98" y="352" width="228" height="66" rx="14" fill="rgba(16,185,129,0.16)" stroke="#34D399" stroke-width="2"/>
      <text x="212" y="378" text-anchor="middle" fill="#A7F3D0" font-size="14.5" font-weight="600" font-family="Poppins">ML EXPECTED</text>
      <text x="212" y="405" text-anchor="middle" fill="#FFFFFF" font-size="23" font-weight="700" font-family="Poppins">445 kW</text>

      <rect x="348" y="352" width="246" height="66" rx="14" fill="rgba(245,158,11,0.18)" stroke="#F59E0B" stroke-width="2"/>
      <text x="471" y="378" text-anchor="middle" fill="#FDE68A" font-size="14.5" font-weight="600" font-family="Poppins">ACTUAL METER</text>
      <text x="471" y="405" text-anchor="middle" fill="#FFFFFF" font-size="22.5" font-weight="700" font-family="Poppins">340 kW (−23.6%)</text>
    </svg>
    <p style="font-size:23px;color:#CBD5E1;text-align:center;max-width:560px;line-height:1.48;margin-top:16px">
      Power drops every afternoon. Passing clouds or a 105 kW fault? Without an ML baseline, it is invisible.
    </p>
  </div>
</div>
""")

# ==============================================================================
# SLIDE 2: THE PROBLEM
# ==============================================================================
add_slide("cream", """
<div class="kicker">THE PROBLEM</div>
<h2 class="title">Raw inverter meters hide silent power losses,<br>and operators diagnose faults by guessing</h2>
<div class="bar"></div>

<div style="display:flex;gap:48px;flex:1;align-items:stretch">
  <div style="flex:1.02;display:flex;flex-direction:column;gap:24px">
    <div class="callout-warm">
      <b>Problem statement:</b> Solar operators only see raw kW fluctuate with the sky — with no weather-adjusted baseline to separate harmless clouds from real equipment loss.
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px">
      <div style="background:#FFF1F2;border:1.5px solid #FECDD3;border-radius:16px;padding:22px 24px">
        <div style="font-size:25px;font-weight:700;color:#9F1239">False weather alarms</div>
        <div style="font-size:21px;color:#881337;margin-top:6px;line-height:1.4">Wasted site visits when low kW is just cloud cover</div>
      </div>
      <div style="background:#FFF1F2;border:1.5px solid #FECDD3;border-radius:16px;padding:22px 24px">
        <div style="font-size:25px;font-weight:700;color:#9F1239">Missed sunny-day faults</div>
        <div style="font-size:21px;color:#881337;margin-top:6px;line-height:1.4">Weeks of lost clean MWh from trips, heat, or soiling</div>
      </div>
    </div>

    <ul style="list-style:disc;padding-left:30px;display:flex;flex-direction:column;gap:16px;font-size:23.5px;line-height:1.48;color:#1E293B;margin-top:4px">
      <li>Sunlight, module heat, clouds, and sun angle constantly shift output — masking 15–30% underperformance.</li>
      <li>Standard inverter portals display raw kW only, without predicting what the plant <i>should</i> generate right now.</li>
      <li>Operators also lack calibrated next-day kWh forecasts to plan grid dispatch and maintenance windows.</li>
    </ul>
  </div>

  <div class="card-white" style="flex:1.05;padding:30px 34px;display:flex;flex-direction:column;justify-content:space-between">
    <div style="font-size:22px;font-weight:700;color:#0E2038;text-align:center">Expected Weather Baseline vs. Actual Inverter Output (Single Day)</div>
    <svg width="100%" height="470" viewBox="0 0 820 470">
      <!-- Grid lines -->
      <g stroke="#E5E7EB" stroke-width="1.5">
        <line x1="85" y1="60" x2="775" y2="60"/>
        <line x1="85" y1="150" x2="775" y2="150"/>
        <line x1="85" y1="240" x2="775" y2="240"/>
        <line x1="85" y1="330" x2="775" y2="330"/>
        <line x1="85" y1="400" x2="775" y2="400"/>
      </g>
      <!-- Y labels -->
      <g fill="#64748B" font-size="18" font-family="Poppins" text-anchor="end">
        <text x="72" y="66">800 kW</text>
        <text x="72" y="156">600 kW</text>
        <text x="72" y="246">400 kW</text>
        <text x="72" y="336">200 kW</text>
        <text x="72" y="406">0 kW</text>
      </g>
      <!-- X labels -->
      <g fill="#64748B" font-size="18" font-family="Poppins" text-anchor="middle">
        <text x="105" y="434">06:00</text>
        <text x="235" y="434">09:00</text>
        <text x="385" y="434">12:00</text>
        <text x="535" y="434">15:00</text>
        <text x="665" y="434">17:00</text>
        <text x="755" y="434">18:30</text>
      </g>
      <!-- Shaded loss gap polygon -->
      <path d="M 235,195 C 300,95 360,72 430,78 C 500,88 555,145 620,235 L 620,398 L 545,398 L 535,235 C 485,180 435,165 385,162 C 325,160 275,182 235,195 Z"
            fill="rgba(245, 158, 11, 0.23)"/>
      <!-- Expected curve (dashed green) -->
      <path d="M 105,396 C 165,330 205,245 235,195 C 300,95 360,72 430,78 C 500,88 555,145 620,235 C 675,310 715,375 755,398"
            fill="none" stroke="#16A34A" stroke-width="5" stroke-dasharray="11 8"/>
      <!-- Actual curve (solid amber/red) -->
      <path d="M 105,397 C 165,334 205,250 235,198 C 275,182 325,160 385,162 C 435,165 485,180 535,235 L 545,398 L 620,398 L 635,260 C 680,322 718,377 755,398"
            fill="none" stroke="#D97706" stroke-width="5.5"/>
      <!-- Annotations -->
      <line x1="395" y1="76" x2="395" y2="162" stroke="#DC2626" stroke-width="3.5"/>
      <text x="395" y="44" text-anchor="middle" fill="#B91C1C" font-size="18" font-weight="700" font-family="Poppins">Thermal &amp; Soiling Gap (−185 kW)</text>
      <rect x="502" y="348" width="162" height="30" rx="8" fill="#FEF2F2" stroke="#FECACA" stroke-width="1.5"/>
      <text x="583" y="369" text-anchor="middle" fill="#B91C1C" font-size="15.5" font-weight="700" font-family="Poppins">0-kW Breaker Trip!</text>
    </svg>
    <div style="display:flex;justify-content:center;gap:28px;font-size:17.5px;color:#334155;font-weight:500;white-space:nowrap">
      <span><b style="color:#16A34A">- - -</b> ML Weather-Expected Output</span>
      <span><b style="color:#D97706">━━</b> Actual Inverter Meter</span>
      <span style="color:#B45309">■ Hidden Energy Loss</span>
    </div>
  </div>
</div>
""", 2)

# ==============================================================================
# SLIDE 3: TARGET USERS
# ==============================================================================
users = [
    ("Commercial &amp; factory rooftops", "0.5–10 MW rooftop arrays where undetected inverter losses directly inflate monthly electricity bills.",
     '<rect x="10" y="14" width="44" height="38" rx="5" stroke="#F59E0B" stroke-width="4" fill="none"/><line x1="24" y1="14" x2="24" y2="52" stroke="#F59E0B" stroke-width="3.5"/><line x1="39" y1="14" x2="39" y2="52" stroke="#F59E0B" stroke-width="3.5"/><line x1="10" y1="27" x2="54" y2="27" stroke="#F59E0B" stroke-width="3.5"/><line x1="10" y1="39" x2="54" y2="39" stroke="#F59E0B" stroke-width="3.5"/>'),
    ("Solar O&amp;M service teams", "Field engineers maintaining dozens of inverters who need fast triage between 0-kW trips, heat, and dust.",
     '<circle cx="32" cy="22" r="10" stroke="#F59E0B" stroke-width="4" fill="none"/><path d="M14 52 C14 40 50 40 50 52" stroke="#F59E0B" stroke-width="4" fill="none" stroke-linecap="round"/>'),
    ("Multi-inverter solar parks", "Utility and microgrid stations needing automated CSV fleet audits instead of manual spreadsheet reviews.",
     '<path d="M10 48 L22 20 L54 20 L42 48 Z" stroke="#F59E0B" stroke-width="4" fill="none"/><line x1="32" y1="48" x2="32" y2="56" stroke="#F59E0B" stroke-width="4"/>'),
    ("Energy &amp; grid planners", "Operators requiring 1–7 day hourly kW and daily kWh solar forecasts to schedule loads and batteries.",
     '<polyline points="10,46 24,32 36,38 52,18" stroke="#F59E0B" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="52" cy="18" r="4.5" fill="#F59E0B"/>'),
]
user_cards = "".join(f"""
  <div class="card-white card-top-amber" style="padding:34px 30px;display:flex;flex-direction:column;gap:18px">
    <svg width="64" height="64" viewBox="0 0 64 64">{svg}</svg>
    <div style="font-size:28px;font-weight:700;color:#0E2038;line-height:1.25">{title}</div>
    <div style="font-size:22px;color:#475569;line-height:1.5">{desc}</div>
  </div>
""" for title, desc, svg in users)

add_slide("cream", f"""
<div class="kicker">TARGET USERS</div>
<h2 class="title">Who needs this?</h2>
<div class="bar"></div>
<p style="font-size:28px;color:#334155;margin-bottom:34px">
  Anyone operating solar inverters who needs weather-adjusted diagnostics and 7-day forecasts without $10,000+ sensor hardware.
</p>

<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:26px;flex:1">
  {user_cards}
</div>

<div class="card-navy" style="margin-top:32px;padding:26px 40px;font-size:27px;font-weight:500">
  Common need: a clear answer to <span style="color:#FBBF24;font-weight:700">"Is my solar plant performing as expected today — and what will it generate tomorrow?"</span>
</div>
""", 3)

# ==============================================================================
# SLIDE 4: WHY IT MATTERS
# ==============================================================================
add_slide("cream", """
<div class="kicker">WHY IT MATTERS</div>
<h2 class="title">Unchecked solar underperformance wastes massive clean energy</h2>
<div class="bar"></div>

<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:30px;margin-top:8px">
  <div class="card-navy" style="padding:40px 36px">
    <div style="font-size:74px;font-weight:800;color:#F59E0B;line-height:1.05">8–25%</div>
    <div style="font-size:24px;color:#E2E8F0;margin-top:18px;line-height:1.45">
      typical annual solar yield lost to undetected inverter trips, thermal derating, partial shading, and soiling
    </div>
  </div>
  <div class="card-navy" style="padding:40px 36px">
    <div style="font-size:74px;font-weight:800;color:#F59E0B;line-height:1.05">$10k+</div>
    <div style="font-size:24px;color:#E2E8F0;margin-top:18px;line-height:1.45">
      upfront CAPEX for on-site pyranometer &amp; reference-cell stations — unaffordable for most commercial sites
    </div>
  </div>
  <div class="card-navy" style="padding:40px 36px">
    <div style="font-size:74px;font-weight:800;color:#F59E0B;line-height:1.05">496</div>
    <div style="font-size:24px;color:#E2E8F0;margin-top:18px;line-height:1.45">
      daytime 0-kW inverter outage intervals exposed automatically in our 11,792-row unseen solar test dataset
    </div>
  </div>
</div>

<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:30px;margin-top:30px;flex:1">
  <div class="card-white" style="padding:32px 34px">
    <div style="font-size:27px;font-weight:700;color:#D97706;margin-bottom:12px">Recoverable clean kWh</div>
    <div style="font-size:22.5px;color:#334155;line-height:1.5">
      Most operational PV losses are fixable. Resetting tripped breakers, cooling hot arrays, or cleaning restores power immediately.
    </div>
  </div>
  <div class="card-white" style="padding:32px 34px">
    <div style="font-size:27px;font-weight:700;color:#D97706;margin-bottom:12px">$0 extra hardware</div>
    <div style="font-size:22.5px;color:#334155;line-height:1.5">
      Pairing standard inverter logs with open meteorological APIs replaces costly hardware sensors with machine learning.
    </div>
  </div>
  <div class="card-white" style="padding:32px 34px">
    <div style="font-size:27px;font-weight:700;color:#D97706;margin-bottom:12px">Smarter grid planning</div>
    <div style="font-size:22.5px;color:#334155;line-height:1.5">
      Multi-day weather-driven solar forecasts help operators schedule loads, storage, and maintenance without guesswork.
    </div>
  </div>
</div>

<div style="font-size:17.5px;color:#64748B;margin-top:22px">
  Data foundation: Kaggle Multi-Inverter Solar Power Generation dataset merged with Open-Meteo historical weather telemetry (77,098 daytime intervals).
</div>
""", 4)

# ==============================================================================
# SLIDE 5: OBJECTIVE
# ==============================================================================
objs = [
    ("1", "Estimate expected AC power", "Predict what each inverter should produce (kW) from irradiation, ambient &amp; module temperature, clouds, humidity, wind, and sun hour."),
    ("2", "Diagnose production gaps", "Compare actual vs. ML-expected power (Loss = Expected − Actual, Performance Ratio = Actual ÷ Expected) across readings or uploaded CSVs."),
    ("3", "Isolate likely root causes", "Distinguish normal nighttime standby from daytime 0-kW inverter outages, +24 °C thermal derating, and soiling/shading losses."),
    ("4", "Forecast 1–7 day generation", "Fetch live Open-Meteo hourly weather, apply NOCT panel-heating physics, and predict 24-hour kW curves and daily kWh totals."),
]
obj_cards = "".join(f"""
  <div class="card-white" style="padding:34px 36px;display:flex;gap:24px;align-items:flex-start">
    <div class="num-badge">{n}</div>
    <div>
      <div style="font-size:29px;font-weight:700;color:#0E2038">{t}</div>
      <div style="font-size:22.5px;color:#475569;margin-top:10px;line-height:1.48">{d}</div>
    </div>
  </div>
""" for n, t, d in objs)

add_slide("cream", f"""
<div class="kicker">OBJECTIVE</div>
<h2 class="title">Turn raw solar logs into calibrated baselines, diagnostics, and forecasts</h2>
<div class="bar"></div>

<div class="callout-warm" style="margin-bottom:32px">
  <b>Main objective:</b> Build an end-to-end machine-learning platform (<b>SolarX</b>) that estimates weather-expected AC power, audits real inverter losses, and forecasts multi-day solar output.
</div>

<div style="display:grid;grid-template-columns:1fr 1fr;gap:26px;flex:1">
  {obj_cards}
</div>
""", 5)

# ==============================================================================
# SLIDE 6: THE SOLUTION, SIMPLY
# ==============================================================================
add_slide("cream", """
<div class="kicker">THE SOLUTION, SIMPLY</div>
<h2 class="title">The big idea: compare real inverter kW with its ML weather twin</h2>
<div class="bar"></div>

<div style="display:flex;align-items:center;justify-content:space-between;gap:34px;flex:1;margin-top:10px">
  <!-- Digital Twin -->
  <div style="flex:1;display:flex;flex-direction:column;align-items:center;text-align:center">
    <div style="font-size:31px;font-weight:700;color:#0E2038;margin-bottom:18px">ML weather twin</div>
    <svg width="310" height="150" viewBox="0 0 310 150">
      <rect x="10" y="10" width="290" height="122" rx="12" fill="#CBD5E1"/>
      <g fill="#1D4ED8">
        <rect x="22" y="22" width="60" height="30" rx="4"/><rect x="88" y="22" width="60" height="30" rx="4"/><rect x="154" y="22" width="60" height="30" rx="4"/><rect x="220" y="22" width="68" height="30" rx="4"/>
        <rect x="22" y="57" width="60" height="30" rx="4"/><rect x="88" y="57" width="60" height="30" rx="4"/><rect x="154" y="57" width="60" height="30" rx="4"/><rect x="220" y="57" width="68" height="30" rx="4"/>
        <rect x="22" y="92" width="60" height="28" rx="4"/><rect x="88" y="92" width="60" height="28" rx="4"/><rect x="154" y="92" width="60" height="28" rx="4"/><rect x="220" y="92" width="68" height="28" rx="4"/>
      </g>
      <rect x="143" y="132" width="24" height="16" fill="#94A3B8"/>
    </svg>
    <p style="font-size:21px;color:#475569;margin:16px 0 24px;max-width:390px;line-height:1.42">
      ML predicts what a <b>healthy</b> inverter should generate from current sunlight &amp; temperature
    </p>
    <div style="width:126px;height:255px;border-radius:16px;background:#16A34A;box-shadow:0 8px 20px rgba(22,163,74,.22)"></div>
    <div style="font-size:34px;font-weight:800;color:#15803D;margin-top:14px">445 kW</div>
  </div>

  <!-- Minus / Gap -->
  <div style="display:flex;flex-direction:column;align-items:center;gap:18px">
    <div style="font-size:52px;font-weight:800;color:#64748B">−</div>
    <div style="border:2.5px dashed #DC2626;background:#FEF2F2;border-radius:16px;padding:18px 24px;text-align:center;max-width:230px">
      <div style="font-size:29px;font-weight:800;color:#B91C1C">105 kW</div>
      <div style="font-size:18.5px;color:#991B1B;margin-top:4px;line-height:1.35">missing = real production loss</div>
    </div>
    <div style="font-size:52px;font-weight:800;color:#64748B">=</div>
  </div>

  <!-- Real Inverter -->
  <div style="flex:1;display:flex;flex-direction:column;align-items:center;text-align:center">
    <div style="font-size:31px;font-weight:700;color:#0E2038;margin-bottom:18px">Actual inverter meter</div>
    <svg width="310" height="150" viewBox="0 0 310 150">
      <rect x="10" y="10" width="290" height="122" rx="12" fill="#CBD5E1"/>
      <g fill="#1D4ED8">
        <rect x="22" y="22" width="60" height="30" rx="4"/><rect x="88" y="22" width="60" height="30" rx="4"/><rect x="154" y="22" width="60" height="30" rx="4" fill="#B45309"/><rect x="220" y="22" width="68" height="30" rx="4" fill="#B45309"/>
        <rect x="22" y="57" width="60" height="30" rx="4"/><rect x="88" y="57" width="60" height="30" rx="4"/><rect x="154" y="57" width="60" height="30" rx="4" fill="#B45309"/><rect x="220" y="57" width="68" height="30" rx="4" fill="#991B1B"/>
        <rect x="22" y="92" width="60" height="28" rx="4"/><rect x="88" y="92" width="60" height="28" rx="4"/><rect x="154" y="92" width="60" height="28" rx="4"/><rect x="220" y="92" width="68" height="28" rx="4" fill="#991B1B"/>
      </g>
      <rect x="143" y="132" width="24" height="16" fill="#94A3B8"/>
    </svg>
    <p style="font-size:21px;color:#475569;margin:16px 0 24px;max-width:390px;line-height:1.42">
      We compare what the inverter <b>actually</b> delivers from telemetry or uploaded CSV logs
    </p>
    <div style="width:126px;height:255px;border-radius:16px;background:#E2E8F0;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden">
      <div style="width:100%;height:195px;background:#D97706;border-radius:12px"></div>
    </div>
    <div style="font-size:34px;font-weight:800;color:#B45309;margin-top:14px">340 kW</div>
  </div>

  <!-- Right Navy Card -->
  <div class="card-navy" style="flex:1.05;padding:42px 38px">
    <div style="font-size:19px;font-weight:700;letter-spacing:0.16em;color:#F59E0B">PERFORMANCE RATIO (PR)</div>
    <div style="font-size:52px;font-weight:800;margin:14px 0">340 ÷ 445 = <span style="color:#F59E0B">76.4%</span></div>
    <p style="font-size:23px;color:#E2E8F0;line-height:1.48">
      The inverter operates at 76.4% of its weather-adjusted potential — revealing a <b>23.6% real loss</b>.
    </p>
    <hr style="border:none;border-top:1px solid rgba(255,255,255,0.16);margin:26px 0">
    <div style="font-size:20px;color:#94A3B8;line-height:1.65">
      <div><b style="color:#4ADE80">PR ≥ 90%</b> → Healthy operation</div>
      <div><b style="color:#FBBF24">PR 75–90%</b> → Warning (heat / soiling)</div>
      <div><b style="color:#F87171">PR &lt; 75% or 0 kW</b> → Critical fault / trip</div>
    </div>
  </div>
</div>
""", 6)

# ==============================================================================
# SLIDE 7: THE SOLUTION, STEP BY STEP
# ==============================================================================
steps4 = [
    ("1", "Ingest &amp; Engineer",
     "Read weather and inverter data, validate ranges, and engineer physical features (thermal rise ΔT and cyclical sun-hour sin/cos).",
     "Example: 0.78 kW/m², ΔT = +18 °C, 12:00"),
    ("2", "Predict Baseline",
     "Score leak-free ML models (Gradient Boosting, XGBoost, Random Forest, Linear Regression) without station-ID memorization.",
     "Example: expected 445.0 kW per inverter"),
    ("3", "Audit &amp; Diagnose",
     "Compute loss kW and Performance Ratio per reading or across a full uploaded plant CSV, isolating outages and thermal stress.",
     "Example: actual 340 kW → 23.6% loss"),
    ("4", "Forecast 1–7 Days",
     "Pull live hourly weather for any GPS site, estimate module heating via NOCT physics, and project 24-hour kW &amp; daily kWh.",
     "Example: tomorrow 5,420 kWh · peak 12:00"),
]
step_cards = "".join(f"""
  <div class="card-white card-top-amber" style="padding:32px 28px;display:flex;flex-direction:column;justify-content:space-between">
    <div>
      <div class="num-badge" style="margin-bottom:22px">{n}</div>
      <div style="font-size:30px;font-weight:800;color:#0E2038;margin-bottom:14px">{t}</div>
      <div style="font-size:21.5px;color:#475569;line-height:1.5">{d}</div>
    </div>
    <div style="background:#FEF3C7;border-left:5px solid #F59E0B;border-radius:10px;padding:14px 16px;font-size:19px;font-weight:600;color:#92400E;margin-top:22px">
      {ex}
    </div>
  </div>
""" for n, t, d, ex in steps4)

add_slide("cream", f"""
<div class="kicker">THE SOLUTION, STEP BY STEP</div>
<h2 class="title">Four simple steps, in plain language</h2>
<div class="bar"></div>

<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:24px;flex:1">
  {step_cards}
</div>

<div style="text-align:center;font-size:23px;color:#64748B;margin-top:26px">
  Supports instant single-point simulation, multi-inverter CSV fleet uploads, and live GPS weather forecasting.
</div>
""", 7)

# ==============================================================================
# SLIDE 8: DIAGNOSTIC DECISION & BENCHMARKS
# ==============================================================================
add_slide("cream", """
<div class="kicker">THE DIAGNOSTIC RULES &amp; BENCHMARKS</div>
<h2 class="title">How SolarX turns ML predictions into clear maintenance decisions</h2>
<div class="bar"></div>

<div style="display:flex;gap:46px;flex:1;align-items:stretch">
  <div style="flex:1.02;display:flex;flex-direction:column;justify-content:space-between">
    <p style="font-size:25px;color:#1E293B;line-height:1.5">
      Every reading is scored against its <b>weather-adjusted ML baseline</b> so teams act on real efficiency losses — never on passing clouds:
    </p>

    <div style="display:flex;flex-direction:column;gap:18px">
      <div style="background:#ECFDF5;border:2px solid #34D399;border-radius:16px;padding:20px 26px;font-size:22.5px;color:#065F46">
        <b>PR ≥ 90% (Healthy):</b> Output matches weather expectation. No visit required.
      </div>
      <div style="background:#FFFBEB;border:2px solid #F59E0B;border-radius:16px;padding:20px 26px;font-size:22.5px;color:#92400E">
        <b>PR 75–90% or ΔT &gt; 24 °C (Warning):</b> Thermal derating, dust buildup, or partial shading — schedule inspection.
      </div>
      <div style="background:#FEF2F2;border:2px solid #F87171;border-radius:16px;padding:20px 26px;font-size:22.5px;color:#991B1B">
        <b>PR &lt; 75% or 0 kW in Sun (Critical):</b> Daytime breaker trip or severe string fault — dispatch technician now.
      </div>
    </div>

    <div style="font-size:19px;color:#64748B;line-height:1.45">
      Evaluated on 11,792 unseen chronological test readings (Jun 13–17) after training on May 15–Jun 7 &amp; validating on Jun 8–12.
    </div>
  </div>

  <div class="card-white" style="flex:1.03;padding:32px 36px;display:flex;flex-direction:column;justify-content:space-between">
    <div>
      <div style="font-size:24px;font-weight:700;color:#0E2038">Chronological Test Set Accuracy (4 ML Models)</div>
      <div style="font-size:18.5px;color:#64748B;margin-top:4px">Mean Absolute Error (kW, lower is better) &amp; Test R² without station-ID leakage</div>
    </div>

    <div style="display:flex;flex-direction:column;gap:24px;margin:18px 0">
      <div>
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:700;color:#0E2038;margin-bottom:8px">
          <span>Gradient Boosting ★ (Winner)</span><span style="color:#15803D">86.50 kW MAE · R² = 0.739</span>
        </div>
        <div style="height:28px;background:#F1F5F9;border-radius:999px;overflow:hidden">
          <div style="width:68%;height:100%;background:linear-gradient(90deg,#16A34A,#22C55E);border-radius:999px"></div>
        </div>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:600;color:#1E293B;margin-bottom:8px">
          <span>Random Forest</span><span>88.77 kW MAE · R² = 0.726</span>
        </div>
        <div style="height:28px;background:#F1F5F9;border-radius:999px;overflow:hidden">
          <div style="width:71%;height:100%;background:#F59E0B;border-radius:999px"></div>
        </div>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:600;color:#1E293B;margin-bottom:8px">
          <span>XGBoost</span><span>90.42 kW MAE · R² = 0.731</span>
        </div>
        <div style="height:28px;background:#F1F5F9;border-radius:999px;overflow:hidden">
          <div style="width:73%;height:100%;background:#0EA5E9;border-radius:999px"></div>
        </div>
      </div>

      <div>
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:600;color:#64748B;margin-bottom:8px">
          <span>Linear Regression (Baseline)</span><span>122.67 kW MAE · R² = 0.694</span>
        </div>
        <div style="height:28px;background:#F1F5F9;border-radius:999px;overflow:hidden">
          <div style="width:96%;height:100%;background:#94A3B8;border-radius:999px"></div>
        </div>
      </div>
    </div>

    <div style="background:#F8FAFC;border:1.5px solid #E2E8F0;border-radius:14px;padding:16px 20px;font-size:19.5px;color:#334155">
      <b>Result:</b> Tree ensembles cut prediction error by <b>29.5%</b> vs. Linear Regression while generalizing cleanly to unseen days.
    </div>
  </div>
</div>
""", 8)

# ==============================================================================
# SLIDE 9: WHERE MACHINE LEARNING & SYSTEM ARCHITECTURE FIT
# ==============================================================================
ml_pillars = [
    ("1", "Weather-to-Power ML Engine",
     "Four regression models trained on 77,098 daytime rows learn non-linear irradiance, thermal rise, cloud, humidity, wind, and cyclical hour effects — served via a private Python FastAPI sidecar."),
    ("2", "C# Clean Architecture Audit Core",
     "ASP.NET Core 10 domain policies validate uploaded CSVs, compute expected-vs-actual Performance Ratios, isolate daytime 0-kW trips and thermal stress, and persist workspace audits in PostgreSQL."),
    ("3", "NOCT Physics + 7-Day Forecast",
     "Live hourly weather from Open-Meteo (with MET Norway &amp; Clear-Sky failover) feeds NOCT panel-heating equations and the ML engine to forecast 24-hour kW curves and daily kWh."),
]
ml_cards = "".join(f"""
  <div class="card-white card-top-blue" style="padding:34px 32px;display:flex;flex-direction:column;gap:16px">
    <div class="num-badge blue">{n}</div>
    <div style="font-size:29px;font-weight:700;color:#0E2038">{t}</div>
    <div style="font-size:21.5px;color:#475569;line-height:1.5">{d}</div>
  </div>
""" for n, t, d in ml_pillars)

add_slide("cream", f"""
<div class="kicker">WHERE MACHINE LEARNING FITS</div>
<h2 class="title">Three tightly integrated layers working together</h2>
<div class="bar"></div>

<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:28px;flex:1">
  {ml_cards}
</div>

<div class="card-navy" style="margin-top:30px;padding:30px 38px">
  <div style="font-size:25px;font-weight:700;color:#F59E0B;margin-bottom:14px">How we validate &amp; test it</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:28px;font-size:20.5px;color:#E2E8F0;line-height:1.48">
    <div><b>Chronological split:</b> Strict date-based Train / Val / Test split prevents future data leakage (86.5 kW Test MAE).</div>
    <div><b>Zero ID leakage:</b> Excluding PLANT_ID &amp; SOURCE_KEY ensures models learn physics, not faulty inverter IDs.</div>
    <div><b>Automated test suites:</b> xUnit Domain, Application &amp; API integration tests + RFC 7807 ProblemDetails validation.</div>
  </div>
</div>
""", 9)

# ==============================================================================
# SLIDE 10: EXPECTED OUTCOME
# ==============================================================================
add_slide("cream", """
<div class="kicker">EXPECTED OUTCOME</div>
<h2 class="title">What the user will see</h2>
<div class="bar"></div>

<div style="display:flex;gap:52px;flex:1;align-items:stretch">
  <!-- Dashboard preview card -->
  <div class="card-white" style="flex:0.95;padding:38px 40px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 18px 44px rgba(15,33,55,0.08)">
    <div style="font-size:22px;color:#64748B;font-weight:500">SolarX &nbsp;·&nbsp; Live Platform Preview</div>

    <div style="display:flex;flex-direction:column;gap:22px;margin:14px 0">
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1.5px solid #F1F5F9;font-size:25px">
        <span style="color:#1E293B">ML Expected AC Power</span>
        <b style="color:#15803D">790.0 kW</b>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1.5px solid #F1F5F9;font-size:25px">
        <span style="color:#1E293B">Actual Inverter Output</span>
        <b style="color:#D97706">612.0 kW (−22.5%)</b>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:16px;border-bottom:1.5px solid #F1F5F9;font-size:25px">
        <span style="color:#1E293B">Fleet Audit Status</span>
        <b style="color:#0E2038">77.5% PR · Warning</b>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:25px">
        <span style="color:#1E293B">Tomorrow 24h Forecast</span>
        <b style="color:#0284C7">5,420 kWh (Peak 12:00)</b>
      </div>
    </div>

    <div style="background:#ECFDF5;border:2.5px solid #16A34A;border-radius:16px;padding:22px;text-align:center;font-size:25px;font-weight:700;color:#166534">
      Action: Inspect thermal rise (+21 °C) &amp; clean array
    </div>
    <div style="text-align:center;font-size:17.5px;color:#94A3B8">Live cloud deployment: solarx-ai.vercel.app</div>
  </div>

  <!-- Deliverables & 4-Phase Plan -->
  <div style="flex:1.08;display:flex;flex-direction:column;justify-content:space-between;padding:8px 0">
    <div>
      <div style="font-size:32px;font-weight:800;color:#D97706;margin-bottom:18px">Deliverables</div>
      <ul style="list-style:disc;padding-left:30px;display:flex;flex-direction:column;gap:14px;font-size:24px;color:#1E293B;line-height:1.45">
        <li>Interactive <b>Angular 22</b> web app (Power Simulator, CSV Fleet Loss Audit, 7-Day Forecast &amp; Model Benchmarks)</li>
        <li><b>ASP.NET Core 10</b> Clean Architecture API (<code>/api/v2</code>) paired with a private <b>Python FastAPI</b> ML inference sidecar</li>
        <li>Reproducible <b>Multi-Stage Docker</b> container, Neon PostgreSQL persistence, and interactive Scalar OpenAPI docs</li>
      </ul>
    </div>

    <div>
      <div style="font-size:32px;font-weight:800;color:#D97706;margin-bottom:18px">4-phase execution plan</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px">
        <div class="card-white card-top-amber" style="padding:20px 18px">
          <div style="font-size:22px;font-weight:800;color:#0E2038">Phase 1</div>
          <div style="font-size:19px;color:#475569;margin-top:8px;line-height:1.4">Dataset merge, EDA &amp; cyclical feature pipeline</div>
        </div>
        <div class="card-white card-top-amber" style="padding:20px 18px">
          <div style="font-size:22px;font-weight:800;color:#0E2038">Phase 2</div>
          <div style="font-size:19px;color:#475569;margin-top:8px;line-height:1.4">4-model training, ID ablation &amp; joblib export</div>
        </div>
        <div class="card-white card-top-amber" style="padding:20px 18px">
          <div style="font-size:22px;font-weight:800;color:#0E2038">Phase 3</div>
          <div style="font-size:19px;color:#475569;margin-top:8px;line-height:1.4">.NET 10 API, Python sidecar &amp; CSV audit engine</div>
        </div>
        <div class="card-white card-top-amber" style="padding:20px 18px">
          <div style="font-size:22px;font-weight:800;color:#0E2038">Phase 4</div>
          <div style="font-size:19px;color:#475569;margin-top:8px;line-height:1.4">Angular 22 UI, 7-day forecast &amp; cloud deploy</div>
        </div>
      </div>
    </div>
  </div>
</div>
""", 10)

# ==============================================================================
# SLIDE 11: SOLARX IN ONE SLIDE (Navy gradient)
# ==============================================================================
summary_cards = [
    ("PROBLEM", "Raw inverter meters hide 8–25% power losses behind changing weather, causing missed faults and guesswork."),
    ("USERS", "Commercial rooftops, solar O&amp;M teams, multi-inverter PV parks, and energy planners."),
    ("WHY IT MATTERS", "Recovers lost clean electricity and delivers 7-day solar forecasts with $0 extra sensor hardware."),
    ("OBJECTIVE", "Predict expected AC power, audit plant losses from CSV logs, and forecast generation using ML."),
]
sum_grid = "".join(f"""
  <div style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);border-left:8px solid #F59E0B;border-radius:18px;padding:36px 40px">
    <div style="font-size:20px;font-weight:700;letter-spacing:0.18em;color:#F59E0B;margin-bottom:14px">{k}</div>
    <div style="font-size:30px;color:#F8FAFC;line-height:1.42;font-weight:400">{v}</div>
  </div>
""" for k, v in summary_cards)

add_slide("navy", f"""
<div style="display:flex;align-items:center;gap:28px;margin-top:14px;margin-bottom:54px">
  {SUN_SVG}
  <div style="font-size:66px;font-weight:800;color:#FFFFFF;letter-spacing:-0.015em">SolarX in one slide</div>
</div>

<div style="display:grid;grid-template-columns:1fr 1fr;gap:34px;flex:1;align-content:start">
  {sum_grid}
</div>

<div style="display:flex;justify-content:space-between;align-items:center;margin-top:36px">
  <div style="font-size:48px;font-weight:800;color:#F59E0B">Thank you</div>
  <div style="font-size:22px;color:#CBD5E1">
    Ahmed Abdelrahman · Yousef Sarhan · Mai Ebrahim · Abdallah Ghazal · Yousef Mustafa
  </div>
</div>
""")

# Render all 11 slides via Playwright to PNG, then assemble PPTX + PDF
png_paths = []
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        headless=True,
        args=["--disable-gpu", "--disable-dev-shm-usage"],
    )
    page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
    for idx, html in enumerate(slides_html, start=1):
        hpath = os.path.join(SLIDES_DIR, f"proposal_slide_{idx:02d}.html")
        ppath = os.path.join(SLIDES_DIR, f"proposal_slide_{idx:02d}.png")
        with open(hpath, "w", encoding="utf-8") as f:
            f.write(html)
        page.goto("file:///" + hpath.replace("\\", "/"), wait_until="load")
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(350)
        page.screenshot(path=ppath, full_page=False)
        png_paths.append(ppath)
        print(f"Rendered proposal_slide_{idx:02d}.png")
    browser.close()

# Build 16:9 PPTX
prs = Presentation()
prs.slide_width = Inches(13.3333)
prs.slide_height = Inches(7.5)
blank = prs.slide_layouts[6]
for ppath in png_paths:
    s = prs.slides.add_slide(blank)
    s.shapes.add_picture(ppath, 0, 0, width=prs.slide_width, height=prs.slide_height)

pptx_out = os.path.join(PROP_DIR, "SolarX_Project_Proposal.pptx")
prs.save(pptx_out)

# Build PDF
imgs = [Image.open(p).convert("RGB") for p in png_paths]
pdf_out = os.path.join(PROP_DIR, "SolarX_Project_Proposal.pdf")
imgs[0].save(pdf_out, save_all=True, append_images=imgs[1:], resolution=144.0)
print(f"SUCCESS: Built {len(png_paths)}-slide Proposal -> {pptx_out} & {pdf_out}")
