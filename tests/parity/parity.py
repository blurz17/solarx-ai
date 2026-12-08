#!/usr/bin/env python3
"""Semantic parity check between the legacy v1 API and the ASP.NET Core v2 API.

Both APIs are called over HTTP. Each response is projected into one canonical
shape using the documented v1 -> v2 mapping, then compared field by field.
Byte-identical JSON is not expected (v1 is snake_case, v2 is camelCase and uses
different status strings), so the mapping lives here and nowhere else.

Usage (both APIs already running):

    python tests/parity/parity.py
    python tests/parity/parity.py --v1-base http://127.0.0.1:8001 --v2-base http://127.0.0.1:8000

Exit code 0 means every compared value matched. Any mismatch prints a
``path: expected != actual`` line and exits 1.

Forecast parity:
    The live Open-Meteo response is nondeterministic. When either side reports a
    live source the harness checks structure, counts, ordering and internal
    arithmetic only. When both sides use the deterministic clear-sky fallback it
    also compares every numeric value. See ``tests/golden/README.md``.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

import requests

HERE = Path(__file__).resolve().parent
GOLDEN = HERE.parent / "golden"
FIXTURE = GOLDEN / "fixtures" / "sample-audit.csv"

PYTHON_TO_ID = {
    "Gradient Boosting": "gradient-boosting",
    "XGBoost": "xgboost",
    "Random Forest": "random-forest",
    "Linear Regression": "linear-regression",
}

STATUS_TO_CODE = {
    "HEALTHY": "HEALTHY",
    "WARNING": "WARNING",
    "WARNING (SOILING / THERMAL)": "WARNING",
    "CRITICAL": "CRITICAL",
    "CRITICAL OUTAGE": "CRITICAL_OUTAGE",
    "CRITICAL UNDERPERFORMANCE": "CRITICAL_UNDERPERFORMANCE",
    "STANDBY (LOW SUN)": "STANDBY",
}

SOURCE_TO_CODE = {
    "Open-Meteo Live Weather Forecast API": "open-meteo",
    "Offline Clear-Sky Fallback Forecast": "clear-sky-fallback",
    "open-meteo": "open-meteo",
    "clear-sky-fallback": "clear-sky-fallback",
}


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def algorithm_id(value: str) -> str:
    return PYTHON_TO_ID.get(value, value.strip().lower().replace(" ", "-"))


def status_code(value: str) -> str:
    return STATUS_TO_CODE.get(value, value)


def source_code(value: str) -> str:
    return SOURCE_TO_CODE.get(value, value)


def get_json(session: requests.Session, url: str, *, timeout: int = 180, **kwargs) -> Any:
    response = session.get(url, timeout=timeout, **kwargs)
    if response.status_code >= 400:
        raise RuntimeError(f"GET {url} -> {response.status_code}: {response.text[:400]}")
    return response.json()


def post_json(session: requests.Session, url: str, body: dict, *, timeout: int = 180) -> Any:
    response = session.post(url, json=body, timeout=timeout)
    if response.status_code >= 400:
        raise RuntimeError(f"POST {url} -> {response.status_code}: {response.text[:400]}")
    return response.json()


def weather_to_v2(features: dict) -> dict:
    return {
        "irradiation": features["irradiation"],
        "ambientTemperature": features["ambient_temperature"],
        "moduleTemperature": features.get("module_temperature"),
        "relativeHumidity": features["relative_humidity"],
        "cloudCover": features["cloud_cover"],
        "windSpeed": features["wind_speed"],
        "hour": features["hour"],
    }


# ---------------------------------------------------------------------------
# Fetching
# ---------------------------------------------------------------------------

def fetch_v1(base: str, session: requests.Session) -> dict[str, Any]:
    base = base.rstrip("/")
    predict = load_json(GOLDEN / "requests" / "predict.json")
    loss = load_json(GOLDEN / "requests" / "loss-check.json")
    demo = load_json(GOLDEN / "requests" / "demo-audit.json")
    csv_form = load_json(GOLDEN / "requests" / "loss-audit-csv.json")
    forecast = load_json(GOLDEN / "requests" / "forecast.json")

    with FIXTURE.open("rb") as handle:
        csv_payload = session.post(
            f"{base}/api/loss-audit-csv",
            data=csv_form["form"],
            files={"file": (FIXTURE.name, handle, "text/csv")},
            timeout=180,
        )
    if csv_payload.status_code >= 400:
        raise RuntimeError(f"v1 CSV audit -> {csv_payload.status_code}: {csv_payload.text[:400]}")

    demo_plant = load_json(GOLDEN / "requests" / "demo-audit-plant.json")

    return {
        "predict": post_json(session, f"{base}/api/predict", predict),
        "loss-check": post_json(session, f"{base}/api/loss-check", loss),
        "demo-audit": get_json(session, f"{base}/api/demo-audit", params=demo, timeout=300),
        "demo-audit-plant": get_json(session, f"{base}/api/demo-audit", params=demo_plant, timeout=300),
        "loss-audit-csv": csv_payload.json(),
        "models": get_json(session, f"{base}/api/models"),
        "forecast": get_json(session, f"{base}/api/forecast", params=forecast, timeout=180),
    }


def fetch_v2(base: str, session: requests.Session) -> dict[str, Any]:
    base = base.rstrip("/")
    predict = load_json(GOLDEN / "requests" / "predict.json")
    loss = load_json(GOLDEN / "requests" / "loss-check.json")
    demo = load_json(GOLDEN / "requests" / "demo-audit.json")
    demo_plant = load_json(GOLDEN / "requests" / "demo-audit-plant.json")
    csv_form = load_json(GOLDEN / "requests" / "loss-audit-csv.json")
    forecast = load_json(GOLDEN / "requests" / "forecast.json")

    predict_v2 = {
        "weather": weather_to_v2(predict["features"]),
        "algorithm": predict["algorithm"],
        "inverterCount": predict["inverter_count"],
    }
    loss_v2 = {
        "actualAcPowerKw": loss["actual_ac_power"],
        "weather": weather_to_v2(loss["features"]),
        "algorithm": loss["algorithm"],
    }
    with FIXTURE.open("rb") as handle:
        csv_payload = session.post(
            f"{base}/api/v2/audits",
            data=csv_form["form"],
            files={"file": (FIXTURE.name, handle, "text/csv")},
            timeout=180,
        )
    if csv_payload.status_code >= 400:
        raise RuntimeError(f"v2 CSV audit -> {csv_payload.status_code}: {csv_payload.text[:400]}")

    forecast_v2 = dict(forecast)
    forecast_v2["inverterCount"] = forecast_v2.pop("inverter_count")

    demo_plant_v2 = {
        "algorithm": demo_plant["algorithm"],
        "plantId": demo_plant["plant_id"],
    }

    return {
        "predict": post_json(session, f"{base}/api/v2/predictions", predict_v2),
        "loss-check": post_json(session, f"{base}/api/v2/loss-assessments", loss_v2),
        "demo-audit": get_json(session, f"{base}/api/v2/audits/demo", params=demo, timeout=300),
        "demo-audit-plant": get_json(
            session, f"{base}/api/v2/audits/demo", params=demo_plant_v2, timeout=300),
        "loss-audit-csv": csv_payload.json(),
        "models": get_json(session, f"{base}/api/v2/models"),
        "forecast": get_json(session, f"{base}/api/v2/forecasts", params=forecast_v2, timeout=180),
    }


# ---------------------------------------------------------------------------
# Canonical projections
# ---------------------------------------------------------------------------

def canon_predict(side: str, value: dict) -> dict:
    if side == "v1":
        return {
            "algorithm": algorithm_id(value["algorithm_used"]),
            "perInverterKw": value["expected_ac_power_per_inverter"],
            "stationTotalKw": value["total_station_ac_power"],
            "inverterCount": value["inverter_count"],
            "models": {algorithm_id(k): v for k, v in value["all_algorithms"].items()},
            "derived": {
                "moduleTemperature": value["engineered_features"]["MODULE_TEMPERATURE"],
                "tempDiff": value["engineered_features"]["TEMP_DIFF"],
                "hourSin": value["engineered_features"]["HOUR_SIN"],
                "hourCos": value["engineered_features"]["HOUR_COS"],
            },
        }

    return {
        "algorithm": value["algorithm"],
        "perInverterKw": value["perInverterKw"],
        "stationTotalKw": value["stationTotalKw"],
        "inverterCount": value["inverterCount"],
        "models": {m["algorithm"]: m["perInverterKw"] for m in value["models"]},
        "derived": value["derived"],
    }


def canon_loss(side: str, value: dict) -> dict:
    if side == "v1":
        return {
            "algorithm": algorithm_id(value["algorithm_used"]),
            "actualKw": value["actual_ac_power"],
            "expectedKw": value["expected_ac_power"],
            "lossKw": value["power_loss"],
            "lossPercent": value["loss_percentage"],
            "performanceRatio": value["performance_ratio"],
            "status": status_code(value["status"]),
            "diagnosis": value["diagnosis"],
            "recommendation": value["recommendation"],
        }

    return {
        "algorithm": value["algorithm"],
        "actualKw": value["actualKw"],
        "expectedKw": value["expectedKw"],
        "lossKw": value["lossKw"],
        "lossPercent": value["lossPercent"],
        "performanceRatio": value["performanceRatio"],
        "status": value["status"],
        "diagnosis": value["diagnosis"],
        "recommendation": value["recommendation"],
    }


def canon_audit(side: str, value: dict) -> dict:
    if side == "v1":
        summary = value["summary"]
        summary_out = {
            "activeReadings": summary["total_active_readings"],
            "inverterCount": summary["total_inverters"],
            "averageActualKw": summary["avg_actual_power"],
            "averageExpectedKw": summary["avg_expected_power"],
            "averageLossKw": summary["avg_loss"],
            "fleetPerformanceRatio": summary["fleet_performance_ratio"],
            "daytimeOutageReadings": summary["daytime_outage_readings"],
            "healthyInverters": summary["healthy_inverters"],
            "warningInverters": summary["warning_inverters"],
            "criticalInverters": summary["critical_inverters"],
        }
        inverters = [
            {
                "plantId": str(item["plant_id"]),
                "sourceKey": item["source_key"],
                "readings": item["readings"],
                "actualKw": item["actual_power"],
                "expectedKw": item["expected_power"],
                "lossKw": item["loss"],
                "performanceRatio": item["performance_ratio"],
                "outageCount": item["outage_count"],
                "status": status_code(item["status"]),
                "recommendation": item["recommendation"],
            }
            for item in value["inverters"]
        ]
        daily = [
            {
                "date": item["date"],
                "actualKw": item["actual_power"],
                "expectedKw": item["expected_power"],
                "lossKw": item["loss"],
                "performanceRatio": item["performance_ratio"],
            }
            for item in value["daily_trend"]
        ]
        algorithm = algorithm_id(value["algorithm_used"])
        plants = [str(p) for p in value["available_plants"]]
    else:
        summary_out = value["summary"]
        inverters = value["inverters"]
        daily = value["dailyTrend"]
        algorithm = value["algorithm"]
        plants = [str(p) for p in value["availablePlants"]]

    inverters = sorted(
        inverters,
        key=lambda item: (-item["lossKw"], item["plantId"], item["sourceKey"]),
    )

    return {
        "algorithm": algorithm,
        "availablePlants": sorted(plants),
        "summary": summary_out,
        "inverters": inverters,
        "dailyTrend": daily,
    }


def canon_models(side: str, value: dict) -> dict:
    if side == "v1":
        benchmarks = {
            algorithm_id(item["name"]): {
                "name": item["name"],
                "isWinner": item["is_winner"],
                "trainMae": item["train_mae"],
                "valMae": item["val_mae"],
                "testMae": item["test_mae"],
                "trainRmse": item["train_rmse"],
                "valRmse": item["val_rmse"],
                "testRmse": item["test_rmse"],
                "trainR2": item["train_r2"],
                "valR2": item["val_r2"],
                "testR2": item["test_r2"],
                "notes": item["notes"],
            }
            for item in value["benchmarks"]
        }
        return {
            "defaultAlgorithm": algorithm_id(value["default_algorithm"]),
            "target": value["target"],
            "totalModels": value["total_models"],
            "loadedAlgorithms": value["algorithms"],
            "algorithmIds": [algorithm_id(name) for name in value["algorithms"]],
            "features": value["features"],
            "benchmarks": benchmarks,
            "featureImportances": value["feature_importances"],
        }

    return {
        "defaultAlgorithm": value["defaultAlgorithm"],
        "target": value["target"],
        "totalModels": value["totalModels"],
        "loadedAlgorithms": value["loadedAlgorithms"],
        "algorithmIds": [item["id"] for item in value["algorithms"]],
        "features": value["features"],
        "benchmarks": {item["algorithm"]: item for item in value["benchmarks"]},
        "featureImportances": value["featureImportances"],
    }


def canon_forecast(side: str, value: dict) -> dict:
    if side == "v1":
        return {
            "source": source_code(value["weather_source"]),
            "timezone": value["timezone"],
            "latitude": value["latitude"],
            "longitude": value["longitude"],
            "inverterCount": value["inverter_count"],
            "algorithm": algorithm_id(value["algorithm_used"]),
            "daily": [
                {
                    "date": item["date"],
                    "peakStationKw": item["peak_station_power"],
                    "totalEnergyKwh": item["total_daily_energy"],
                    "peakHour": item["peak_hour"],
                    "averageCloudCover": item["avg_cloud_cover"],
                    "maxTemperatureC": item["max_temp"],
                }
                for item in value["daily_summaries"]
            ],
            "hourly": [
                {
                    "time": item["time"],
                    "date": item["date"],
                    "hour": item["hour"],
                    "irradiation": item["irradiation"],
                    "shortwaveRadiationWm2": item["shortwave_radiation"],
                    "ambientTemperatureC": item["ambient_temp"],
                    "cloudCover": item["cloud_cover"],
                    "humidity": item["humidity"],
                    "windSpeed": item["wind_speed"],
                    "predictedPerInverterKw": item["predicted_per_inverter"],
                    "predictedStationTotalKw": item["predicted_station_total"],
                }
                for item in value["hourly"]
            ],
        }

    return {
        "source": value["source"],
        "timezone": value["timezone"],
        "latitude": value["location"]["latitude"],
        "longitude": value["location"]["longitude"],
        "inverterCount": value["inverterCount"],
        "algorithm": value["algorithm"],
        "daily": value["daily"],
        "hourly": value["hourly"],
    }


CANONICALIZERS = {
    "predict": canon_predict,
    "loss-check": canon_loss,
    "demo-audit": canon_audit,
    "demo-audit-plant": canon_audit,
    "loss-audit-csv": canon_audit,
    "models": canon_models,
    "forecast": canon_forecast,
}

DETERMINISTIC = ("predict", "loss-check", "demo-audit", "demo-audit-plant", "loss-audit-csv", "models")


# ---------------------------------------------------------------------------
# Comparison
# ---------------------------------------------------------------------------

def compare(expected: Any, actual: Any, path: str, errors: list[str], warnings: list[str],
            tol: float = 1e-6) -> None:
    if isinstance(expected, bool) or isinstance(actual, bool):
        if expected != actual:
            errors.append(f"{path}: {expected!r} != {actual!r}")
        return

    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        scale = max(1.0, abs(float(expected)), abs(float(actual)))
        if abs(float(expected) - float(actual)) > tol * scale:
            errors.append(f"{path}: {expected!r} != {actual!r}")
        return

    if isinstance(expected, dict) and isinstance(actual, dict):
        for key in expected:
            if key not in actual:
                errors.append(f"{path}.{key}: missing in v2")
            else:
                compare(expected[key], actual[key], f"{path}.{key}", errors, warnings, tol)
        for key in actual:
            if key not in expected:
                warnings.append(f"{path}.{key}: extra in v2")
        return

    if isinstance(expected, list) and isinstance(actual, list):
        if len(expected) != len(actual):
            errors.append(f"{path}: length {len(expected)} != {len(actual)}")
            return
        for index, (left, right) in enumerate(zip(expected, actual)):
            compare(left, right, f"{path}[{index}]", errors, warnings, tol)
        return

    if expected != actual:
        errors.append(f"{path}: {expected!r} != {actual!r}")


def check_forecast_structure(value: dict, label: str, errors: list[str]) -> None:
    hourly = value["hourly"]
    daily = value["daily"]
    days = len(daily)

    if days < 1:
        errors.append(f"{label}.daily: no days returned")
        return

    if len(hourly) != 24 * days:
        errors.append(f"{label}.hourly: expected {24 * days} rows, got {len(hourly)}")

    dates = [item["date"] for item in daily]
    for index, day in enumerate(daily):
        rows = [item for item in hourly if item["date"] == day["date"]]
        if len(rows) != 24:
            errors.append(f"{label}.daily[{index}]: expected 24 hourly rows, got {len(rows)}")
            continue

        if [row["hour"] for row in rows] != list(range(24)):
            errors.append(f"{label}.daily[{index}]: hours are not 0..23 in order")

        if day["peakHour"] != f"{max(rows, key=lambda r: r['predictedStationTotalKw'])['hour']:02d}:00":
            errors.append(f"{label}.daily[{index}].peakHour does not match the peak hourly row")

        for row in rows:
            expected_total = row["predictedPerInverterKw"] * value["inverterCount"]
            if abs(row["predictedStationTotalKw"] - expected_total) > 0.011 * max(1, value["inverterCount"]):
                errors.append(
                    f"{label}.daily[{index}]: station total {row['predictedStationTotalKw']} "
                    f"!= per-inverter {row['predictedPerInverterKw']} x {value['inverterCount']}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--v1-base", default="http://127.0.0.1:8001")
    parser.add_argument("--v2-base", default="http://127.0.0.1:8000")
    parser.add_argument("--json-out", type=Path, help="optional path for the canonical snapshots")
    args = parser.parse_args()

    session = requests.Session()

    print(f"v1: {args.v1_base}")
    print(f"v2: {args.v2_base}")
    print()

    v1 = fetch_v1(args.v1_base, session)
    v2 = fetch_v2(args.v2_base, session)

    all_errors: list[str] = []
    all_warnings: list[str] = []
    snapshots: dict[str, Any] = {}

    for capability in DETERMINISTIC:
        expected = CANONICALIZERS[capability]("v1", v1[capability])
        actual = CANONICALIZERS[capability]("v2", v2[capability])
        errors: list[str] = []
        warnings: list[str] = []
        compare(expected, actual, capability, errors, warnings)
        snapshots[capability] = {"v1": expected, "v2": actual}

        status = "PASS" if not errors else "FAIL"
        print(f"[{status}] {capability}")
        for line in errors:
            print(f"    ERROR {line}")
        for line in warnings:
            print(f"    note  {line}")

        golden_path = GOLDEN / "responses" / f"{capability}.json"
        if golden_path.exists():
            golden = load_json(golden_path)
            golden_errors: list[str] = []
            golden_warnings: list[str] = []
            compare(CANONICALIZERS[capability]("v1", golden), expected, f"{capability}.golden",
                    golden_errors, golden_warnings)
            if golden_errors:
                status = "FAIL"
                for line in golden_errors:
                    print(f"    ERROR golden drift {line}")
                errors.extend(golden_errors)

        all_errors.extend(errors)
        all_warnings.extend(warnings)

    v1_forecast = CANONICALIZERS["forecast"]("v1", v1["forecast"])
    v2_forecast = CANONICALIZERS["forecast"]("v2", v2["forecast"])
    snapshots["forecast"] = {"v1": v1_forecast, "v2": v2_forecast}

    forecast_errors: list[str] = []
    for label, value in (("v1", v1_forecast), ("v2", v2_forecast)):
        for key in ("source", "timezone", "latitude", "longitude", "inverterCount", "algorithm"):
            if value[key] != v1_forecast[key]:
                forecast_errors.append(f"{label}.{key}: {value[key]!r} != v1 {v1_forecast[key]!r}")
        check_forecast_structure(value, label, forecast_errors)

    both_fallback = (
        v1_forecast["source"] == "clear-sky-fallback"
        and v2_forecast["source"] == "clear-sky-fallback"
    )
    if both_fallback:
        compare(v1_forecast, v2_forecast, "forecast", forecast_errors, [])
    else:
        print("[PASS] forecast (numerics skipped: live weather)")
        print("    note  run both sides with the weather call blocked to compare numbers")

    status = "PASS" if not forecast_errors else "FAIL"
    print(f"[{status}] forecast")
    for line in forecast_errors:
        print(f"    ERROR {line}")
    all_errors.extend(forecast_errors)

    if args.json_out:
        args.json_out.write_text(json.dumps(snapshots, indent=2, ensure_ascii=False) + "\n",
                                 encoding="utf-8")

    print()
    if all_errors:
        print(f"FAILED: {len(all_errors)} semantic difference(s)")
        return 1

    print(f"OK: all capabilities match after normalisation ({len(all_warnings)} additive note(s))")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
