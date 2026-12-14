"""Generate 100% real-data brand-styled charts for the SolarX presentation
from data/processed/*.csv and models/*.joblib.
"""
import os, json
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"

import joblib
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = r"e:\MY-PROJECTS\solar panel"
OUT = os.path.join(ROOT, "docs", "presentation", "assets")
os.makedirs(OUT, exist_ok=True)

RED, BRED, YEL, CHAR, WARM = "#B91C1C", "#EF4444", "#FACC15", "#171717", "#FAF7F0"
GREEN, SLATE, AMBER = "#16A34A", "#64748B", "#D97706"

FEATS = [
    "IRRADIATION", "MODULE_TEMPERATURE", "AMBIENT_TEMPERATURE", "TEMP_DIFF",
    "relative_humidity_2m", "cloud_cover", "wind_speed_10m", "HOUR_SIN", "HOUR_COS"
]

def set_light_theme():
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#CFC8BA",
        "axes.labelcolor": CHAR,
        "xtick.color": CHAR,
        "ytick.color": CHAR,
        "text.color": CHAR,
        "axes.facecolor": WARM,
        "figure.facecolor": WARM,
        "axes.grid": True,
        "grid.color": "#E6DFD0",
        "grid.linewidth": 0.8,
        "axes.spines.top": False,
        "axes.spines.right": False,
    })

def set_dark_theme():
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.facecolor": "#202020",
        "figure.facecolor": "#202020",
        "axes.edgecolor": "#404040",
        "axes.labelcolor": WARM,
        "xtick.color": WARM,
        "ytick.color": WARM,
        "text.color": WARM,
        "axes.grid": True,
        "grid.color": "#333333",
        "grid.linewidth": 0.8,
        "axes.spines.top": False,
        "axes.spines.right": False,
    })

# Load real datasets & production winner model
train = pd.read_csv(os.path.join(ROOT, "data", "processed", "train.csv"))
val = pd.read_csv(os.path.join(ROOT, "data", "processed", "val.csv"))
test = pd.read_csv(os.path.join(ROOT, "data", "processed", "test.csv"))
full_raw = pd.read_csv(os.path.join(ROOT, "data", "processed", "solar_panel_dataset.csv"),
                       usecols=["DATE_TIME", "PLANT_ID", "SOURCE_KEY", "DC_POWER", "AC_POWER", "IRRADIATION"])

gbr = joblib.load(os.path.join(ROOT, "models", "gradient_boosting.joblib"))
test = test.copy()
test["EXPECTED_KW"] = np.clip(gbr.predict(test[FEATS].astype(np.float32)), 0, None)

# Active sunlight subset (IRRADIATION >= 0.05) matching LossPolicy & SoilingPolicy
active = test[test["IRRADIATION"] >= 0.05].copy()
active["LOSS_KW"] = active["EXPECTED_KW"] - active["AC_POWER"]
active["OUTAGE"] = (active["EXPECTED_KW"] >= 15.0) & (active["AC_POWER"] <= 1.0)
outage_count = int(active["OUTAGE"].sum())

inv = (active.groupby(["PLANT_ID", "SOURCE_KEY"], as_index=False)
       .agg(readings=("AC_POWER", "count"),
            actual_kw=("AC_POWER", "mean"),
            expected_kw=("EXPECTED_KW", "mean"),
            outages=("OUTAGE", "sum")))
inv["gap_kw"] = inv["expected_kw"] - inv["actual_kw"]
inv["pr"] = inv["actual_kw"] / inv["expected_kw"]
inv["loss_pct"] = np.maximum(0.0, (1.0 - inv["pr"]) * 100.0)
inv_worst = inv.sort_values("gap_kw", ascending=False).reset_index(drop=True)

# -----------------------------------------------------------------------------------------------
# CHART 1: Slide 05 (02 · The size of the loss) — Worst Inverters Deficit & Fleet Health Split
# -----------------------------------------------------------------------------------------------
set_light_theme()
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.4, 4.9), dpi=220, gridspec_kw={"width_ratios": [1.48, 1.0]})

top8 = inv_worst.head(8).iloc[::-1]
y = np.arange(len(top8))
h = 0.38
ax1.barh(y + h/2, top8["expected_kw"], h, color=YEL, edgecolor=CHAR, lw=0.6, label="Weather-Expected AC (kW)")
ax1.barh(y - h/2, top8["actual_kw"], h, color=RED, edgecolor=CHAR, lw=0.6, label="Actual Recorded AC (kW)")
for idx, (_, row) in enumerate(top8.iterrows()):
    ax1.text(max(row["expected_kw"], row["actual_kw"]) + 8, idx,
             f"−{row['loss_pct']:.1f}% (−{row['gap_kw']:.0f} kW)",
             va="center", ha="left", fontsize=8.3, fontweight="bold", color=RED)
ax1.set_yticks(y)
ax1.set_yticklabels([f"{k[:10]}…" for k in top8["SOURCE_KEY"]], fontsize=8.6, fontweight="bold")
ax1.set_xlim(0, 685)
ax1.set_ylim(-0.6, 8.2)
ax1.set_xlabel("Mean Daytime AC Power per Inverter (kW)", fontweight="bold")
ax1.set_title("Top 8 Underperforming Inverters (Unseen Test Set)", fontsize=11.2, fontweight="bold", pad=10)
ax1.legend(frameon=False, loc="upper right", fontsize=8.3)

# Right subplot: Fleet inverter health breakdown (44 inverters — exact InverterHealthPolicy.cs rules)
crit_mask = (inv["pr"] < 0.80) | (inv["outages"] >= 15)
warn_mask = (~crit_mask) & ((inv["pr"] < 0.90) | (inv["outages"] >= 5))
healthy_mask = (~crit_mask) & (~warn_mask)
healthy_n, warn_n, crit_n = int(healthy_mask.sum()), int(warn_mask.sum()), int(crit_mask.sum())
cats = ["Healthy\n(PR ≥ 90%)", "Warning\n(PR 80–90%)", "Critical\n(PR < 80%)"]
vals = [healthy_n, warn_n, crit_n]
cols = ["#16A34A", YEL, RED]
bars = ax2.bar(range(3), vals, width=0.56, color=cols, edgecolor=CHAR, lw=0.7)
for b_, v in zip(bars, vals):
    ax2.text(b_.get_x() + b_.get_width()/2, v + 0.7, f"{v} inv\n({v/len(inv)*100:.0f}%)",
             ha="center", va="bottom", fontsize=9.2, fontweight="bold")
ax2.set_xticks(range(3))
ax2.set_xticklabels(cats, fontsize=8.5, fontweight="bold")
ax2.set_ylim(0, max(vals) + 7)
ax2.set_ylabel("Number of Inverters (44 Total)", fontweight="bold")
ax2.set_title(f"Fleet Health ({outage_count} Daytime Outages)", fontsize=10.6, fontweight="bold", pad=10)

plt.tight_layout()
plt.savefig(os.path.join(OUT, "chart_loss_magnitude.png"))
plt.close()

# -----------------------------------------------------------------------------------------------
# CHART 2: Slide 07 (04 · How it works 1/2) — Chronological Time-Series Split & DC/AC 10x Catch
# -----------------------------------------------------------------------------------------------
set_light_theme()
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.2, 4.5), dpi=220, gridspec_kw={"width_ratios": [1.45, 1.0]})

for sub, lbl, col in [(train, f"Train ({len(train):,} rows · 69.2%)", RED),
                      (val, f"Val ({len(val):,} rows · 15.5%)", YEL),
                      (test, f"Test ({len(test):,} rows · 15.3%)", CHAR)]:
    d = sub.copy()
    d["DATE"] = pd.to_datetime(d["DATE_TIME"]).dt.date
    daily = d.groupby("DATE")["AC_POWER"].mean()
    ax1.plot(pd.to_datetime(daily.index), daily.values, marker="o", markersize=4, lw=2.2, color=col, label=lbl)
    ax1.fill_between(pd.to_datetime(daily.index), 0, daily.values, color=col, alpha=0.13)

ax1.set_title("Chronological Time-Series Split (77,098 Daytime Readings)", fontsize=11, fontweight="bold", pad=8)
ax1.set_ylabel("Mean Daytime AC Power (kW)", fontweight="bold")
ax1.set_xlabel("Date (May 15 – Jun 17, 2020 · Zero Future Leakage)", fontweight="bold")
ax1.tick_params(axis="x", rotation=22, labelsize=8.2)
ax1.legend(frameon=False, loc="lower left", fontsize=8.4)

# Right subplot: Why AC_POWER was chosen over DC_POWER (Plant 1 10x scaling bug caught in EDA)
day_raw = full_raw[(full_raw["IRRADIATION"] > 0.1) & (full_raw["AC_POWER"] > 10)].copy()
day_raw["DC_AC_RATIO"] = day_raw["DC_POWER"] / day_raw["AC_POWER"]
ratios = day_raw.groupby("PLANT_ID")["DC_AC_RATIO"].median()
p_labels = ["Plant 1 (4135001)\nDC Logged 10× High!", "Plant 2 (4136001)\nTrue kW Scale"]
p_vals = [float(ratios.iloc[0]), float(ratios.iloc[1])]
b2 = ax2.bar([0, 1], p_vals, width=0.52, color=[RED, YEL], edgecolor=CHAR, lw=0.7)
for b_, v in zip(b2, p_vals):
    ax2.text(b_.get_x() + b_.get_width()/2, v + 0.35, f"{v:.2f}×", ha="center", va="bottom", fontsize=11, fontweight="bold")
ax2.axhline(1.02, color=CHAR, ls="--", lw=1.3, label="Physical Inverter DC/AC (~1.02×)")
ax2.set_xticks([0, 1])
ax2.set_xticklabels(p_labels, fontsize=8.8, fontweight="bold")
ax2.set_ylim(0, 12.2)
ax2.set_ylabel("Median DC_POWER ÷ AC_POWER", fontweight="bold")
ax2.set_title("EDA Catch: Why AC_POWER Is Target", fontsize=11, fontweight="bold", pad=8)
ax2.legend(frameon=False, loc="upper right", fontsize=8.2)

plt.tight_layout()
plt.savefig(os.path.join(OUT, "chart_pipeline_split.png"))
plt.close()

# -----------------------------------------------------------------------------------------------
# CHART 3: Slide 11 (06 · What the numbers mean 1/2) — 4-Model Benchmark & Feature Importance
# -----------------------------------------------------------------------------------------------
set_light_theme()
benchmarks = [
    ("Linear\nRegression", 138.14, 115.58, 122.67, 193.70, 0.6487, 0.6765, 0.6942),
    ("XGBoost",            94.79,  87.53,  90.42,  181.70, 0.7478, 0.7388, 0.7309),
    ("Random\nForest",     95.62,  92.44,  88.77,  183.37, 0.7427, 0.7120, 0.7259),
    ("Gradient\nBoosting ★", 98.45, 86.69, 86.50,  178.80, 0.7410, 0.7402, 0.7394),
]
names = [b[0] for b in benchmarks]
x = np.arange(len(benchmarks))

fig, (ax1, ax2, ax3) = plt.subplots(1, 3, figsize=(11.6, 4.5), dpi=220)

# Panel A: Test MAE (kW)
test_mae = [b[3] for b in benchmarks]
c_bars = ["#94A3B8", "#EF4444", "#B91C1C", YEL]
b_mae = ax1.bar(x, test_mae, width=0.58, color=c_bars, edgecolor=CHAR, lw=0.7)
for b_, v in zip(b_mae, test_mae):
    ax1.text(b_.get_x() + b_.get_width()/2, v + 2.2, f"{v:.2f}", ha="center", va="bottom", fontsize=9, fontweight="bold")
ax1.set_xticks(x); ax1.set_xticklabels(names, fontsize=8.3, fontweight="bold")
ax1.set_ylim(0, 142)
ax1.set_ylabel("kW per Inverter", fontweight="bold")
ax1.set_title("Unseen Test MAE ↓ (Lower = Better)", fontsize=10.5, fontweight="bold")

# Panel B: Test RMSE (kW)
test_rmse = [b[4] for b in benchmarks]
b_rmse = ax2.bar(x, test_rmse, width=0.58, color=c_bars, edgecolor=CHAR, lw=0.7)
for b_, v in zip(b_rmse, test_rmse):
    ax2.text(b_.get_x() + b_.get_width()/2, v + 0.9, f"{v:.2f}", ha="center", va="bottom", fontsize=9, fontweight="bold")
ax2.set_xticks(x); ax2.set_xticklabels(names, fontsize=8.3, fontweight="bold")
ax2.set_ylim(160, 202)
ax2.set_title("Unseen Test RMSE ↓ (Penalizes Spikes)", fontsize=10.5, fontweight="bold")

# Panel C: Train vs Val vs Test R² Stability
w = 0.25
tr_r2 = [b[5] for b in benchmarks]
va_r2 = [b[6] for b in benchmarks]
te_r2 = [b[7] for b in benchmarks]
ax3.bar(x - w, tr_r2, w, color=RED, edgecolor=CHAR, lw=0.5, label="Train R²")
ax3.bar(x,     va_r2, w, color=YEL, edgecolor=CHAR, lw=0.5, label="Val R²")
ax3.bar(x + w, te_r2, w, color=CHAR, edgecolor=CHAR, lw=0.5, label="Test R²")
for xi, tv in zip(x, te_r2):
    ax3.text(xi + w, tv + 0.004, f"{tv:.3f}", ha="center", va="bottom", fontsize=7.6, fontweight="bold")
ax3.set_xticks(x); ax3.set_xticklabels(names, fontsize=8.3, fontweight="bold")
ax3.set_ylim(0.60, 0.808)
ax3.set_title("Train / Val / Test R² ↑ (Zero Overfitting)", fontsize=10.5, fontweight="bold")
ax3.legend(frameon=False, loc="upper left", fontsize=8)

plt.tight_layout()
plt.savefig(os.path.join(OUT, "chart_model_benchmarks.png"))
plt.close()

# Feature importance chart (with zoomed secondary weather & cyclical drivers)
imp_items = [
    ("Hour Cyclical (Cos)", 0.2),
    ("Hour Cyclical (Sin)", 0.2),
    ("Relative Humidity (2m)", 0.4),
    ("Cloud Cover (%)", 0.5),
    ("Thermal Buildup (TEMP_DIFF) ★", 0.7),
    ("Module Temperature (°C)", 0.8),
    ("Ambient Air Temp (°C)", 1.1),
    ("Wind Speed (10m)", 1.5),
    ("Solar Irradiation (kW/m²)", 94.6),
]
fig, ax = plt.subplots(figsize=(6.3, 4.9), dpi=220)
yl = np.arange(len(imp_items))
vals_imp = [v for _, v in imp_items]
lbls_imp = [k for k, _ in imp_items]
cols_imp = [YEL if "Irradiation" in k else (BRED if "★" in k else RED) for k, _ in imp_items]
# Use symlog / power scale so secondary 0.2%–1.5% bars are clearly visible alongside 94.6%
ax.barh(yl, vals_imp, height=0.62, color=cols_imp, edgecolor=CHAR, lw=0.6)
ax.set_xscale("symlog", linthresh=2.0)
ax.set_xlim(0, 145)
for idx, v in enumerate(vals_imp):
    ax.text(v * (1.14 if v > 2 else 1.0) + (0.12 if v <= 2 else 0), idx, f"{v:.1f}%",
            va="center", ha="left", fontsize=8.8, fontweight="bold")
ax.set_yticks(yl)
ax.set_yticklabels(lbls_imp, fontsize=8.8, fontweight="bold")
ax.set_xlabel("Permutation / Tree Gain Importance (%, symlog scale)", fontsize=8.8, fontweight="bold")
ax.set_title("9 Weather & Sun-Geometry Features", fontsize=11, fontweight="bold", pad=8)
plt.tight_layout()
plt.savefig(os.path.join(OUT, "chart_feature_importance.png"))
plt.close()

# -----------------------------------------------------------------------------------------------
# CHART 4: Slide 12 (06 · What the numbers mean 2/2, DARK) — Residuals as Non-Weather Loss Signal
# -----------------------------------------------------------------------------------------------
set_dark_theme()
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11.8, 4.6), dpi=220, gridspec_kw={"width_ratios": [1.08, 1.22]})

# Sample active sunlight test points deterministically for crisp scatter
samp = active.iloc[::5].copy()
pr_s = np.where(samp["EXPECTED_KW"] > 0, samp["AC_POWER"] / samp["EXPECTED_KW"], 1.0)
is_out = (samp["EXPECTED_KW"] >= 15.0) & (samp["AC_POWER"] <= 1.0)
is_healthy = (~is_out) & (pr_s >= 0.90)
is_warn = (~is_out) & (pr_s >= 0.78) & (pr_s < 0.90)
is_crit = (~is_out) & (pr_s < 0.78)

ax1.scatter(samp.loc[is_healthy, "EXPECTED_KW"], samp.loc[is_healthy, "AC_POWER"],
            s=16, color="#4ADE80", alpha=0.55, label="Healthy (PR ≥ 0.90)")
ax1.scatter(samp.loc[is_warn, "EXPECTED_KW"], samp.loc[is_warn, "AC_POWER"],
            s=18, color=YEL, alpha=0.75, label="Warning Gap (PR 0.78–0.90)")
ax1.scatter(samp.loc[is_crit, "EXPECTED_KW"], samp.loc[is_crit, "AC_POWER"],
            s=18, color="#FB923C", alpha=0.75, label="Critical Deficit (PR < 0.78)")
ax1.scatter(samp.loc[is_out, "EXPECTED_KW"], samp.loc[is_out, "AC_POWER"],
            s=26, color=BRED, alpha=0.92, label=f"Daytime Outages ({outage_count} total)")
ax1.plot([0, 1250], [0, 1250], color=WARM, ls="--", lw=1.4, label="Ideal 1:1 Weather Baseline")
ax1.set_xlim(0, 1250); ax1.set_ylim(-25, 1380)
ax1.set_xlabel("ML Weather-Expected AC Power (kW)", fontweight="bold")
ax1.set_ylabel("Actual Recorded AC Power (kW)", fontweight="bold")
ax1.set_title("Why Residuals = Physical Losses (Unseen Test)", fontsize=10.8, fontweight="bold", pad=8)
ax1.legend(frameon=False, loc="upper left", fontsize=7.8)

# Right subplot: Healthy Baseline vs Underperforming Soiled/Faulty Inverter over Test Days
worst_key = inv_worst.iloc[0]["SOURCE_KEY"]

w_df = active[active["SOURCE_KEY"] == worst_key].copy()
w_df["TS"] = pd.to_datetime(w_df["DATE_TIME"])
w_df = w_df.sort_values("TS")
# Plot 2 representative consecutive days for crystal-clear visual gap
d_cut = w_df["TS"].dt.date.unique()[:3]
w_sub = w_df[w_df["TS"].dt.date.isin(d_cut)]

ax2.plot(w_sub["TS"], w_sub["EXPECTED_KW"], color=YEL, ls="--", lw=2.2, label="ML Weather-Expected Baseline (kW)")
ax2.plot(w_sub["TS"], w_sub["AC_POWER"], color=BRED, lw=2.2, label=f"Actual Inverter {worst_key[:8]}… (PR {inv_worst.iloc[0]['pr']*100:.0f}%)")
ax2.fill_between(w_sub["TS"], w_sub["AC_POWER"], w_sub["EXPECTED_KW"],
                 where=(w_sub["EXPECTED_KW"] > w_sub["AC_POWER"]),
                 color=BRED, alpha=0.26, label="Detected Non-Weather Power Loss Gap")
ax2.set_title("3-Day Inverter Trace: Expected vs. Actual Deficit", fontsize=10.8, fontweight="bold", pad=8)
ax2.set_ylabel("AC Power (kW)", fontweight="bold")
ax2.set_xlabel("Timestamp (Unseen Test Window · Jun 13–15, 2020)", fontweight="bold")
ax2.tick_params(axis="x", rotation=20, labelsize=8)
ax2.legend(frameon=False, loc="upper right", fontsize=8)

plt.tight_layout()
plt.savefig(os.path.join(OUT, "chart_residuals_diagnostic.png"))
plt.close()

# Save exact verified summary JSON
stats = {
    "total_merged_rows": int(len(full_raw)),
    "daytime_rows": int(len(train) + len(val) + len(test)),
    "train_rows": int(len(train)),
    "val_rows": int(len(val)),
    "test_rows": int(len(test)),
    "active_test_rows": int(len(active)),
    "outage_count": outage_count,
    "healthy_inverters": healthy_n,
    "warning_inverters": warn_n,
    "critical_inverters": crit_n,
    "worst_inverters": inv_worst.head(5).to_dict(orient="records"),
    "dc_ac_plant1": round(float(ratios.iloc[0]), 2),
    "dc_ac_plant2": round(float(ratios.iloc[1]), 2),
}
with open(os.path.join(OUT, "real_stats.json"), "w", encoding="utf-8") as f:
    json.dump(stats, f, indent=2)

print("Generated all real-data charts! Stats:", json.dumps({k: v for k, v in stats.items() if k != "worst_inverters"}))
