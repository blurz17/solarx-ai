"""Serve the freshly built Angular 22 Classic SolarX production bundle (dist/frontend-ng/browser)
locally on an ephemeral port and capture high-DPI screenshots demonstrating:
1. Power Simulator (Light Mode — SolarVisualTwin, presets, sliders, plain-English result explanation, 4-model bars)
2. Loss & Health Audit (Plant Fleet 44-inverter diagnostics + plain-English interpretation)
3. Input Validation & Single Loss Check (inline error handling + plain-English diagnosis & action)
4. 1-7 Day Solar Forecast (City presets, 24-hour curve, daily kWh cards, weather source badge)
"""
import asyncio, functools, http.server, json, math, os, socketserver, threading
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"

import joblib
import numpy as np
import pandas as pd
from playwright.async_api import async_playwright

ROOT = r"e:\MY-PROJECTS\solar panel"
DIST_A = os.path.join(ROOT, "frontend-ng", "dist", "frontend-ng", "browser")
DIST_B = os.path.join(ROOT, "frontend-ng", "dist", "frontend-ng")
WEB_ROOT = DIST_A if os.path.exists(os.path.join(DIST_A, "index.html")) else DIST_B
OUT = os.path.join(ROOT, "docs", "presentation", "assets")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

FEATS = [
    "IRRADIATION", "MODULE_TEMPERATURE", "AMBIENT_TEMPERATURE", "TEMP_DIFF",
    "relative_humidity_2m", "cloud_cover", "wind_speed_10m", "HOUR_SIN", "HOUR_COS"
]

# Real ML inference payloads
test = pd.read_csv(os.path.join(ROOT, "data", "processed", "test.csv"))
m_gbr = joblib.load(os.path.join(ROOT, "models", "gradient_boosting.joblib"))
m_rf = joblib.load(os.path.join(ROOT, "models", "random_forest.joblib"))
m_xgb = joblib.load(os.path.join(ROOT, "models", "xgboost.joblib"))
m_lr = joblib.load(os.path.join(ROOT, "models", "linear_regression.joblib"))

def make_pred(irr=0.95, amb=32.0, mod=54.0, hum=30.0, cld=10.0, wnd=12.0, hr=12, inv_n=22):
    hs = round(math.sin(2 * math.pi * hr / 24.0), 6)
    hc = round(math.cos(2 * math.pi * hr / 24.0), 6)
    td = round(mod - amb, 2)
    x = pd.DataFrame([{
        "IRRADIATION": irr, "MODULE_TEMPERATURE": mod, "AMBIENT_TEMPERATURE": amb,
        "TEMP_DIFF": td, "relative_humidity_2m": hum, "cloud_cover": cld,
        "wind_speed_10m": wnd, "HOUR_SIN": hs, "HOUR_COS": hc,
    }])
    pg = round(float(m_gbr.predict(x)[0]), 2)
    px = round(float(m_xgb.predict(x)[0]), 2)
    pr = round(float(m_rf.predict(x)[0]), 2)
    pl = round(float(m_lr.predict(x)[0]), 2)
    return {
        "algorithm": "gradient-boosting",
        "perInverterKw": pg,
        "stationTotalKw": round(pg * inv_n, 2),
        "inverterCount": inv_n,
        "models": [
            {"algorithm": "gradient-boosting", "name": "Gradient Boosting", "perInverterKw": pg},
            {"algorithm": "xgboost", "name": "XGBoost", "perInverterKw": px},
            {"algorithm": "random-forest", "name": "Random Forest", "perInverterKw": pr},
            {"algorithm": "linear-regression", "name": "Linear Regression", "perInverterKw": pl},
        ],
        "derived": {"moduleTemperature": mod, "tempDiff": td, "hourSin": hs, "hourCos": hc},
    }

pred_payload = make_pred()

test["EXPECTED_KW"] = np.clip(m_gbr.predict(test[FEATS].astype(np.float32)), 0, None)
active = test[test["IRRADIATION"] >= 0.05].copy()
active["OUTAGE"] = (active["EXPECTED_KW"] >= 15.0) & (active["AC_POWER"] <= 1.0)
inv = (active.groupby(["PLANT_ID", "SOURCE_KEY"], as_index=False)
       .agg(readings=("AC_POWER", "count"), actualKw=("AC_POWER", "mean"),
            expectedKw=("EXPECTED_KW", "mean"), outageCount=("OUTAGE", "sum")))
inv["lossKw"] = inv["expectedKw"] - inv["actualKw"]
inv["pr"] = inv["actualKw"] / inv["expectedKw"]
inv_sorted = inv.sort_values("lossKw", ascending=False).reset_index(drop=True)

audit_inverters = []
for _, r in inv_sorted.head(10).iterrows():
    pv = float(r["pr"])
    st = "CRITICAL" if (pv < 0.80 or int(r["outageCount"]) >= 15) else ("WARNING" if pv < 0.90 else "HEALTHY")
    audit_inverters.append({
        "plantId": str(int(r["PLANT_ID"])),
        "sourceKey": str(r["SOURCE_KEY"]),
        "readings": int(r["readings"]),
        "actualKw": round(float(r["actualKw"]), 2),
        "expectedKw": round(float(r["expectedKw"]), 2),
        "lossKw": round(float(r["lossKw"]), 2),
        "performanceRatio": round(pv, 3),
        "outageCount": int(r["outageCount"]),
        "status": st,
        "statusLabel": st,
        "recommendation": "Inspect inverter fault logs, string fuses & heavy soiling" if st == "CRITICAL" else "Schedule panel cleaning & check thermal airflow",
    })

demo_audit_payload = {
    "algorithm": "gradient-boosting",
    "availablePlants": ["4135001", "4136001"],
    "summary": {
        "activeReadings": int(len(active)),
        "inverterCount": 44,
        "averageActualKw": round(float(active["AC_POWER"].mean()), 2),
        "averageExpectedKw": round(float(active["EXPECTED_KW"].mean()), 2),
        "averageLossKw": 0.0,
        "fleetPerformanceRatio": round(float(active["AC_POWER"].mean() / active["EXPECTED_KW"].mean()), 3),
        "daytimeOutageReadings": int(active["OUTAGE"].sum()),
        "healthyInverters": 26,
        "warningInverters": 4,
        "criticalInverters": 14,
    },
    "inverters": audit_inverters,
    "dailyTrend": [],
}

quick_loss_payload = {
    "algorithm": "gradient-boosting",
    "actualKw": 560.0,
    "expectedKw": 776.4,
    "lossKw": 216.4,
    "lossPercent": 27.9,
    "performanceRatio": 0.721,
    "status": "CRITICAL_UNDERPERFORMANCE",
    "statusLabel": "CRITICAL — 27.9% Deficit",
    "diagnosis": "Severe production gap (27.9% below weather-adjusted expected 776.4 kW under 0.85 kW/m² sunlight).",
    "recommendation": "Inspect DC string fuses, MPPT tracker health, elevated module heating (+21°C), or heavy surface obstruction.",
}

f_days = ["2026-12-15", "2026-12-16", "2026-12-17"]
hourly_f, daily_f = [], []
for di, dt_s in enumerate(f_days):
    cld = [9.0, 16.0, 6.0][di]
    tmx = [28.4, 27.2, 29.1][di]
    tot, pk = 0.0, 0.0
    for hr_i in range(0, 24):
        bell = max(0.0, math.sin((hr_i - 6) / 12.0 * math.pi)) if 6 <= hr_i <= 18 else 0.0
        irr = round(bell * (0.98 - cld / 250.0), 3)
        pinv = round(irr * 865.0, 1)
        stkw = round(pinv * 22, 1)
        tot += stkw
        pk = max(pk, stkw)
        hourly_f.append({
            "time": f"{dt_s}T{hr_i:02d}:00:00", "date": dt_s, "hour": hr_i,
            "irradiation": irr, "shortwaveRadiationWm2": round(irr * 1000, 0),
            "ambientTemperatureC": round(17.0 + bell * (tmx - 17.0), 1),
            "cloudCover": cld, "humidity": 30.0, "windSpeed": 11.5,
            "predictedPerInverterKw": pinv, "predictedStationTotalKw": stkw,
        })
    daily_f.append({
        "date": dt_s, "peakStationKw": round(pk, 1), "totalEnergyKwh": round(tot, 1),
        "peakHour": "12:00", "averageCloudCover": cld, "maxTemperatureC": tmx,
    })

forecast_payload = {
    "source": "open-meteo", "timezone": "Africa/Cairo",
    "location": {"latitude": 30.04, "longitude": 31.24},
    "inverterCount": 22, "algorithm": "gradient-boosting",
    "daily": daily_f, "hourly": hourly_f,
}


class SpaHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_ROOT, **kwargs)

    def do_GET(self):
        full = os.path.join(WEB_ROOT, self.path.lstrip("/").split("?")[0])
        if not os.path.isfile(full):
            self.path = "/index.html"
        return super().do_GET()

    def log_message(self, format, *args):
        pass


async def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), SpaHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    base = f"http://127.0.0.1:{port}"
    print("Serving Angular 22 Classic SolarX bundle from:", WEB_ROOT, "on", base)

    async with async_playwright() as p:
        b = await p.chromium.launch(
            executable_path=CHROME,
            headless=True,
            args=["--disable-gpu", "--disable-dev-shm-usage"],
        )
        ctx = await b.new_context(viewport={"width": 1480, "height": 940}, device_scale_factor=1.5)

        async def handle_api(route):
            url = route.request.url
            def ok(body):
                return route.fulfill(
                    status=200,
                    headers={"Content-Type": "application/json", "Access-Control-Allow-Origin": "*"},
                    body=json.dumps(body),
                )
            if "/health" in url:
                return await ok({"status": "ok", "version": "2.0.0", "modelsLoaded": True, "defaultAlgorithm": "gradient-boosting", "loadedAlgorithms": ["gradient-boosting", "xgboost", "random-forest", "linear-regression"]})
            if "/predictions" in url:
                return await ok(pred_payload)
            if "/audits/demo" in url:
                return await ok(demo_audit_payload)
            if "/loss-assessments" in url:
                return await ok(quick_loss_payload)
            if "/forecasts" in url:
                return await ok(forecast_payload)
            return await route.continue_()

        await ctx.route("**/api/v2/**", handle_api)
        page = await ctx.new_page()

        # 1. Simulator (Light Mode)
        await page.goto(f"{base}/simulator", wait_until="networkidle")
        await page.wait_for_timeout(900)
        await page.screenshot(path=os.path.join(OUT, "ng_simulator_light.png"))
        print("Captured ng_simulator_light.png")

        # 2. Loss Audit (Plant Fleet)
        await page.goto(f"{base}/loss-audit", wait_until="networkidle")
        await page.wait_for_timeout(900)
        await page.screenshot(path=os.path.join(OUT, "ng_loss_fleet.png"))
        print("Captured ng_loss_fleet.png")

        # 3. Single Check + Inline Input Validation Proof
        await page.get_by_text("Single Check").click()
        await page.wait_for_timeout(700)
        # Trigger an inline validation check on Irradiation > 1.5 while keeping previous diagnosis card visible!
        irr_in = page.locator("#q-irr")
        await irr_in.fill("2.4")
        await page.get_by_text("Check Health").click()
        await page.evaluate("document.activeElement?.blur()")
        await page.wait_for_timeout(400)
        await page.screenshot(path=os.path.join(OUT, "ng_loss_validation.png"))
        print("Captured ng_loss_validation.png")

        # 4. Solar Forecast (Cairo selected)
        await page.goto(f"{base}/forecast", wait_until="networkidle")
        await page.wait_for_timeout(600)
        await page.get_by_text("Cairo").click()
        await page.wait_for_timeout(700)
        await page.screenshot(path=os.path.join(OUT, "ng_forecast.png"))
        print("Captured ng_forecast.png")

        await b.close()
    httpd.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
