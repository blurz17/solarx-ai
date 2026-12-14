"""Generate isometric 3D Solar PV vector illustrations (SVG -> PNG via headless Chrome)
matching the exact isometric style, colors (#171717, #B91C1C, #EF4444, #FACC15, #FAF7F0), and glow filters
of AWS.ML.Project's make_cutaway.py.
"""
import asyncio, math, os, shutil
from playwright.async_api import async_playwright

ROOT = r"e:\MY-PROJECTS\solar panel"
PRES = os.path.join(ROOT, "docs", "presentation")
ASSETS = os.path.join(PRES, "assets")
os.makedirs(ASSETS, exist_ok=True)

DEPI_SRC = r"E:\MY-PROJECTS\AWS.ML.Project\docs\infographic\depi_logo.png"
if os.path.exists(DEPI_SRC):
    shutil.copy(DEPI_SRC, os.path.join(ASSETS, "depi_logo.png"))

C30, S30 = math.cos(math.radians(30)), 0.5


def make_iso(ox, oy, scale):
    def iso(x, y, z):
        return (ox + (x - y) * C30 * scale, oy + (x + y) * S30 * scale - z * scale)

    def pts(*pp):
        return " ".join(f"{iso(*p)[0]:.1f},{iso(*p)[1]:.1f}" for p in pp)

    return iso, pts


def build_cover_svg():
    iso, pts = make_iso(860.0, 565.0, 82.0)
    svg = []
    A = svg.append
    A('''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
<defs>
 <linearGradient id="pvClean" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#3B2F0C"/><stop offset="0.55" stop-color="#1E293B"/><stop offset="1" stop-color="#0F172A"/>
 </linearGradient>
 <linearGradient id="pvSoiled" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#5C2418"/><stop offset="0.6" stop-color="#3B1814"/><stop offset="1" stop-color="#231210"/>
 </linearGradient>
 <linearGradient id="dustMask" x1="0" y1="1" x2="1" y2="0">
  <stop offset="0" stop-color="#D97706" stop-opacity="0.52"/><stop offset="0.6" stop-color="#EF4444" stop-opacity="0.28"/><stop offset="1" stop-color="#78350F" stop-opacity="0.08"/>
 </linearGradient>
 <filter id="glow" x="-35%" y="-35%" width="170%" height="170%">
  <feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
 </filter>
 <filter id="soft"><feGaussianBlur stdDeviation="16"/></filter>
 <marker id="ay" markerUnits="userSpaceOnUse" markerWidth="24" markerHeight="24" refX="19" refY="12" orient="auto">
  <path d="M0,2 L22,12 L0,22 z" fill="#FACC15"/>
 </marker>
 <marker id="ar" markerUnits="userSpaceOnUse" markerWidth="24" markerHeight="24" refX="19" refY="12" orient="auto">
  <path d="M0,2 L22,12 L0,22 z" fill="#EF4444"/>
 </marker>
 <marker id="ag" markerUnits="userSpaceOnUse" markerWidth="24" markerHeight="24" refX="19" refY="12" orient="auto">
  <path d="M0,2 L22,12 L0,22 z" fill="#4ADE80"/>
 </marker>
</defs>''')

    # Isometric ground grid
    for i in range(-4, 10):
        a, b = iso(i, -3, 0), iso(i, 8, 0)
        A(f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="#ffffff" stroke-opacity="0.048"/>')
    for j in range(-3, 9):
        a, b = iso(-4, j, 0), iso(9, j, 0)
        A(f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" stroke="#ffffff" stroke-opacity="0.048"/>')

    def draw_array(x0, y0, w, d, z_front, z_back, clean=True):
        # Shadow pad
        A(f'<polygon points="{pts((x0-0.25,y0-0.2,0),(x0+w+0.25,y0-0.2,0),(x0+w+0.25,y0+d+0.25,0),(x0-0.25,y0+d+0.25,0))}" fill="#000" opacity="0.52" filter="url(#soft)"/>')
        # Mounting struts
        for sx in [x0 + 0.35, x0 + w / 2, x0 + w - 0.35]:
            p_bf, p_tf = iso(sx, y0 + d, 0), iso(sx, y0 + d, z_front)
            p_bb, p_tb = iso(sx, y0, 0), iso(sx, y0, z_back)
            A(f'<line x1="{p_bf[0]:.1f}" y1="{p_bf[1]:.1f}" x2="{p_tf[0]:.1f}" y2="{p_tf[1]:.1f}" stroke="#9CA3AF" stroke-opacity="0.55" stroke-width="3.5"/>')
            A(f'<line x1="{p_bb[0]:.1f}" y1="{p_bb[1]:.1f}" x2="{p_tb[0]:.1f}" y2="{p_tb[1]:.1f}" stroke="#9CA3AF" stroke-opacity="0.45" stroke-width="3.5"/>')
            A(f'<line x1="{p_bf[0]:.1f}" y1="{p_bf[1]:.1f}" x2="{p_bb[0]:.1f}" y2="{p_bb[1]:.1f}" stroke="#6B7280" stroke-opacity="0.35" stroke-width="2.5"/>')

        # Frame thickness (front lip & right lip)
        tk = 0.14
        border = "#FACC15" if clean else "#EF4444"
        fill_id = "url(#pvClean)" if clean else "url(#pvSoiled)"
        A(f'<polygon points="{pts((x0,y0+d,z_front-tk),(x0+w,y0+d,z_front-tk),(x0+w,y0+d,z_front),(x0,y0+d,z_front))}" fill="#262626" stroke="{border}" stroke-opacity="0.65" stroke-width="1.5"/>')
        A(f'<polygon points="{pts((x0+w,y0,z_back-tk),(x0+w,y0+d,z_front-tk),(x0+w,y0+d,z_front),(x0+w,y0,z_back))}" fill="#1F1F1F" stroke="{border}" stroke-opacity="0.65" stroke-width="1.5"/>')

        # Main PV glass plane
        A(f'<polygon points="{pts((x0,y0,z_back),(x0+w,y0,z_back),(x0+w,y0+d,z_front),(x0,y0+d,z_front))}" fill="{fill_id}" stroke="{border}" stroke-width="2.8"/>')

        # PV cell grid lines (6 cols x 3 rows)
        cols, rows = 6, 3
        for c in range(1, cols):
            fx = x0 + w * c / cols
            p1, p2 = iso(fx, y0, z_back), iso(fx, y0 + d, z_front)
            A(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="{border}" stroke-opacity="0.34" stroke-width="1.4"/>')
        for r in range(1, rows):
            t = r / rows
            fy = y0 + d * t
            fz = z_back + (z_front - z_back) * t
            p1, p2 = iso(x0, fy, fz), iso(x0 + w, fy, fz)
            A(f'<line x1="{p1[0]:.1f}" y1="{p1[1]:.1f}" x2="{p2[0]:.1f}" y2="{p2[1]:.1f}" stroke="{border}" stroke-opacity="0.34" stroke-width="1.4"/>')

        if clean:
            # Active golden cell glow highlights
            for c in [0, 2, 4]:
                x1, x2 = x0 + w * c / cols + 0.08, x0 + w * (c + 1) / cols - 0.08
                y1, y2 = y0 + 0.15, y0 + d - 0.15
                z1 = z_back + (z_front - z_back) * ((y1 - y0) / d)
                z2 = z_back + (z_front - z_back) * ((y2 - y0) / d)
                A(f'<polygon points="{pts((x1,y1,z1),(x2,y1,z1),(x2,y2,z2),(x1,y2,z2))}" fill="#FACC15" fill-opacity="0.16" filter="url(#glow)"/>')
        else:
            # Soiling dust layer + hotspot patch
            A(f'<polygon points="{pts((x0+0.12,y0+0.12,z_back-0.05),(x0+w-0.12,y0+0.12,z_back-0.05),(x0+w-0.12,y0+d-0.12,z_front+0.05),(x0+0.12,y0+d-0.12,z_front+0.05))}" fill="url(#dustMask)"/>')
            # Hotspot cells
            for (cx, r0) in [(1, 1), (3, 0), (4, 1)]:
                x1, x2 = x0 + w * cx / cols + 0.06, x0 + w * (cx + 1) / cols - 0.06
                t1, t2 = r0 / rows + 0.04, (r0 + 1) / rows - 0.04
                y1, y2 = y0 + d * t1, y0 + d * t2
                z1, z2 = z_back + (z_front - z_back) * t1, z_back + (z_front - z_back) * t2
                A(f'<polygon points="{pts((x1,y1,z1),(x2,y1,z1),(x2,y2,z2),(x1,y2,z2))}" fill="#EF4444" fill-opacity="0.48" stroke="#EF4444" stroke-width="1.8" filter="url(#glow)"/>')

    # Back array: Soiled / Hot underperforming array (PR = 0.78)
    draw_array(0.2, -0.6, 4.5, 2.2, 0.85, 2.25, clean=False)
    # Front array: Clean weather-expected baseline array (PR = 0.98)
    draw_array(-0.4, 2.4, 4.5, 2.2, 0.75, 2.15, clean=True)

    # Smart Inverter Cabinet on right
    ix, iy, iw, idp, ih = 4.9, 1.5, 1.25, 1.15, 2.05
    A(f'<polygon points="{pts((ix-0.2,iy-0.2,0),(ix+iw+0.2,iy-0.2,0),(ix+iw+0.2,iy+idp+0.2,0),(ix-0.2,iy+idp+0.2,0))}" fill="#000" opacity="0.55" filter="url(#soft)"/>')
    A(f'<polygon points="{pts((ix,iy+idp,0),(ix+iw,iy+idp,0),(ix+iw,iy+idp,ih),(ix,iy+idp,ih))}" fill="#1E1E1E" stroke="#FACC15" stroke-width="2.2"/>')
    A(f'<polygon points="{pts((ix+iw,iy,0),(ix+iw,iy+idp,0),(ix+iw,iy+idp,ih),(ix+iw,iy,ih))}" fill="#151515" stroke="#FACC15" stroke-opacity="0.7" stroke-width="2"/>')
    A(f'<polygon points="{pts((ix,iy,ih),(ix+iw,iy,ih),(ix+iw,iy+idp,ih),(ix,iy+idp,ih))}" fill="#292524" stroke="#FACC15" stroke-width="2.2"/>')
    # Screen glow on inverter front
    A(f'<polygon points="{pts((ix+0.22,iy+idp+0.01,1.15),(ix+iw-0.22,iy+idp+0.01,1.15),(ix+iw-0.22,iy+idp+0.01,1.72),(ix+0.22,iy+idp+0.01,1.72))}" fill="#4ADE80" fill-opacity="0.28" stroke="#4ADE80" stroke-width="2" filter="url(#glow)"/>')

    # Glowing Sun (top-left of array scene)
    sx, sy = 250, 290
    A(f'<circle cx="{sx}" cy="{sy}" r="135" fill="#FACC15" opacity="0.12" filter="url(#soft)"/>')
    A(f'<circle cx="{sx}" cy="{sy}" r="50" fill="#FACC15" filter="url(#glow)"/>')
    A(f'<circle cx="{sx}" cy="{sy}" r="32" fill="#FFFBEB"/>')

    # Irradiance rays hitting both arrays
    targets = [(0.9, 3.4, 1.45), (2.7, 3.5, 1.40), (1.3, 0.5, 1.55), (3.3, 0.5, 1.55)]
    for tx_i, ty_i, tz_i in targets:
        tx, ty = iso(tx_i, ty_i, tz_i)
        dx, dy = tx - sx, ty - sy
        L = math.hypot(dx, dy)
        ex, ey = tx - dx / L * 22, ty - dy / L * 22
        A(f'<line x1="{sx + dx / L * 72:.1f}" y1="{sy + dy / L * 72:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="#FACC15" stroke-width="4" stroke-dasharray="13 9" stroke-linecap="round" opacity="0.92" marker-end="url(#ay)" filter="url(#glow)"/>')

    # Thermal & Soiling Loss curved arrows rising off back soiled array
    def curve(p0, p1, lift, color, marker):
        (x0, y0), (x1, y1) = iso(*p0), iso(*p1)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 - lift
        A(f'<path d="M{x0:.1f},{y0:.1f} Q{cx:.1f},{cy:.1f} {x1:.1f},{y1:.1f}" fill="none" stroke="{color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="13 9" opacity="0.95" marker-end="url(#{marker})" filter="url(#glow)"/>')

    curve((1.5, 0.4, 1.7), (1.2, -1.0, 4.3), 45, "#EF4444", "ar")
    curve((2.9, 0.5, 1.65), (3.4, -0.8, 4.5), 50, "#FB923C", "ar")
    curve((4.0, 0.7, 1.45), (5.3, -0.4, 3.8), 45, "#EF4444", "ar")

    # Clean AC Power flow from front clean array -> inverter -> grid output
    curve((4.1, 3.4, 1.3), (5.2, 2.2, 1.4), 35, "#FACC15", "ay")
    curve((6.15, 2.0, 1.4), (7.6, 2.0, 1.7), 25, "#4ADE80", "ag")

    # Floating HUD tags on the 3D scene (focused on AC Power Prediction & Loss Estimation)
    p_soiled = iso(2.4, -0.8, 4.7)
    A(f'<rect x="{p_soiled[0]-155:.1f}" y="{p_soiled[1]-26:.1f}" width="310" height="44" rx="22" fill="#181212" fill-opacity="0.94" stroke="#EF4444" stroke-width="2"/>')
    A(f'<text x="{p_soiled[0]:.1f}" y="{p_soiled[1]+3:.1f}" text-anchor="middle" fill="#FCA5A5" font-family="Segoe UI,Arial,sans-serif" font-size="18" font-weight="800">Production Loss Gap (−23.6%)</text>')

    p_clean = iso(1.9, 4.9, 0.35)
    A(f'<rect x="{p_clean[0]-165:.1f}" y="{p_clean[1]-10:.1f}" width="330" height="44" rx="22" fill="#141414" fill-opacity="0.94" stroke="#FACC15" stroke-width="2"/>')
    A(f'<text x="{p_clean[0]:.1f}" y="{p_clean[1]+19:.1f}" text-anchor="middle" fill="#FACC15" font-family="Segoe UI,Arial,sans-serif" font-size="18" font-weight="800">ML Predicted AC Baseline (kW)</text>')

    p_inv = iso(6.9, 2.1, 2.35)
    A(f'<rect x="{p_inv[0]-122:.1f}" y="{p_inv[1]-24:.1f}" width="244" height="42" rx="21" fill="#121A14" fill-opacity="0.94" stroke="#4ADE80" stroke-width="2"/>')
    A(f'<text x="{p_inv[0]:.1f}" y="{p_inv[1]+3:.1f}" text-anchor="middle" fill="#4ADE80" font-family="Segoe UI,Arial,sans-serif" font-size="17" font-weight="800">Inverter AC Output (kW)</text>')

    A("</svg>")
    return "".join(svg)


def build_problem_split_svg():
    """Split visual for Slide 04 (01 · The problem): Why raw kW meters cannot distinguish weather drops from real system losses."""
    svg = [
        '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1640 430" width="1640" height="430">
<defs>
 <filter id="gl" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <linearGradient id="pvc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E3A8A"/><stop offset="1" stop-color="#0F172A"/></linearGradient>
 <linearGradient id="pvd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7F1D1D"/><stop offset="0.55" stop-color="#451A03"/><stop offset="1" stop-color="#1C1917"/></linearGradient>
</defs>
<!-- Left Card: Scenario A (Cloudy Sky, Healthy Inverter) -->
<rect x="16" y="14" width="760" height="402" rx="26" fill="rgba(255,255,255,0.045)" stroke="rgba(250,204,21,0.45)" stroke-width="2"/>
<text x="48" y="58" fill="#FACC15" font-family="Segoe UI,Arial" font-size="17" font-weight="800" letter-spacing="2">CASE A · CLOUDY WEATHER DROP (HEALTHY SYSTEM)</text>
<circle cx="155" cy="145" r="36" fill="#FACC15" opacity="0.55" filter="url(#gl)"/>
<path d="M125,178 H252 A28,28 0 0,0 255,124 A38,38 0 0,0 184,108 A30,30 0 0,0 130,126 A26,26 0 0,0 125,178 Z" fill="#64748B" stroke="#CBD5E1" stroke-width="2"/>
<line x1="215" y1="192" x2="320" y2="255" stroke="#FACC15" stroke-width="3" stroke-dasharray="9 8" opacity="0.55"/>
<line x1="250" y1="188" x2="385" y2="252" stroke="#FACC15" stroke-width="3" stroke-dasharray="9 8" opacity="0.55"/>
<polygon points="270,295 500,295 455,220 235,220" fill="url(#pvc)" stroke="#FACC15" stroke-width="2.6"/>
<line x1="312" y1="220" x2="347" y2="295" stroke="#FACC15" stroke-opacity="0.35" stroke-width="1.5"/>
<line x1="385" y1="220" x2="423" y2="295" stroke="#FACC15" stroke-opacity="0.35" stroke-width="1.5"/>
<line x1="252" y1="257" x2="478" y2="257" stroke="#FACC15" stroke-opacity="0.35" stroke-width="1.5"/>
<text x="368" y="335" text-anchor="middle" fill="#E5E7EB" font-family="Segoe UI,Arial" font-size="18" font-weight="700">Irradiation: 0.42 kW/m² · Expected AC: 340 kW (PR = 100%)</text>
<rect x="535" y="162" width="212" height="156" rx="18" fill="#141414" stroke="#FACC15" stroke-width="2"/>
<text x="641" y="196" text-anchor="middle" fill="#9CA3AF" font-family="Consolas,monospace" font-size="15" font-weight="700">INVERTER METER</text>
<text x="641" y="252" text-anchor="middle" fill="#FACC15" font-family="Segoe UI,Arial" font-size="44" font-weight="800">340 kW</text>
<rect x="556" y="274" width="170" height="28" rx="14" fill="rgba(74,222,128,0.16)"/>
<text x="641" y="293" text-anchor="middle" fill="#4ADE80" font-family="Segoe UI,Arial" font-size="14" font-weight="800">✔ 0 kW LOSS (NORMAL)</text>
<text x="48" y="384" fill="#D1D5DB" font-family="Segoe UI,Arial" font-size="19" font-weight="600">Lower kW is 100% explained by weather — zero hardware or yield fault.</text>

<!-- Center VS Badge -->
<circle cx="820" cy="215" r="38" fill="#EF4444" stroke="#FAF7F0" stroke-width="3"/>
<text x="820" y="212" text-anchor="middle" fill="#FAF7F0" font-family="Segoe UI,Arial" font-size="18" font-weight="800">SAME</text>
<text x="820" y="232" text-anchor="middle" fill="#FACC15" font-family="Segoe UI,Arial" font-size="16" font-weight="800">340 kW!</text>

<!-- Right Card: Scenario B (Clear Sunlight, Hidden Inverter/Thermal/Array Loss) -->
<rect x="864" y="14" width="760" height="402" rx="26" fill="rgba(185,28,28,0.14)" stroke="#EF4444" stroke-width="2.2"/>
<text x="896" y="58" fill="#FCA5A5" font-family="Segoe UI,Arial" font-size="17" font-weight="800" letter-spacing="2">CASE B · BRIGHT SUN + UNDERPERFORMANCE (PR = 76%)</text>
<circle cx="995" cy="138" r="44" fill="#FACC15" filter="url(#gl)"/>
<circle cx="995" cy="138" r="26" fill="#FFFBEB"/>
<line x1="1042" y1="164" x2="1155" y2="235" stroke="#FACC15" stroke-width="4" stroke-dasharray="10 7"/>
<line x1="1028" y1="182" x2="1110" y2="245" stroke="#FACC15" stroke-width="4" stroke-dasharray="10 7"/>
<line x1="1055" y1="148" x2="1225" y2="232" stroke="#FACC15" stroke-width="4" stroke-dasharray="10 7"/>
<polygon points="1105,295 1335,295 1290,220 1070,220" fill="url(#pvd)" stroke="#EF4444" stroke-width="2.8"/>
<circle cx="1145" cy="252" r="14" fill="#EF4444" opacity="0.55"/>
<circle cx="1215" cy="264" r="22" fill="#D97706" opacity="0.55"/>
<circle cx="1265" cy="246" r="16" fill="#EF4444" opacity="0.55"/>
<text x="1202" y="335" text-anchor="middle" fill="#FCA5A5" font-family="Segoe UI,Arial" font-size="18" font-weight="700">Irradiation: 0.78 kW/m² · Expected AC: 445 kW (−105 kW Gap!)</text>
<rect x="1375" y="162" width="218" height="156" rx="18" fill="#141414" stroke="#EF4444" stroke-width="2.2"/>
<text x="1484" y="196" text-anchor="middle" fill="#9CA3AF" font-family="Consolas,monospace" font-size="15" font-weight="700">INVERTER METER</text>
<text x="1484" y="252" text-anchor="middle" fill="#EF4444" font-family="Segoe UI,Arial" font-size="44" font-weight="800">340 kW</text>
<rect x="1396" y="274" width="176" height="28" rx="14" fill="rgba(239,68,68,0.24)"/>
<text x="1484" y="293" text-anchor="middle" fill="#FCA5A5" font-family="Segoe UI,Arial" font-size="14" font-weight="800">⚠ −23.6% REAL LOSS</text>
<text x="896" y="384" fill="#FCA5A5" font-family="Segoe UI,Arial" font-size="19" font-weight="700">Without expected AC power estimation, this 105 kW loss stays invisible.</text>
</svg>'''
    ]
    return "".join(svg)


async def render_all():
    jobs = [
        ("solar_cutaway", build_cover_svg(), 1600, 1000),
        ("solar_problem_split", build_problem_split_svg(), 1640, 430),
    ]
    async with async_playwright() as p:
        b = await p.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            headless=True,
            args=["--disable-gpu", "--disable-dev-shm-usage"],
        )
        for name, svg_str, w, h in jobs:
            hp = os.path.join(ASSETS, f"{name}.html")
            png = os.path.join(ASSETS, f"{name}.png")
            with open(hp, "w", encoding="utf-8") as f:
                f.write(f'<!doctype html><html><body style="margin:0;background:transparent">{svg_str}</body></html>')
            pg = await b.new_page(viewport={"width": w, "height": h})
            await pg.goto("file:///" + hp.replace("\\", "/"))
            await pg.screenshot(path=png, omit_background=True)
            await pg.close()
            print("Rendered:", png, os.path.getsize(png))
        await b.close()


if __name__ == "__main__":
    asyncio.run(render_all())
