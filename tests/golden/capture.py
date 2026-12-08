"""Capture golden JSON responses from the legacy Python API (v1).

The goldens in this directory are the regression baseline for the ASP.NET Core
migration. They are produced by calling the still-running legacy FastAPI app,
never by importing implementation internals, so they reflect real wire output.

Usage (from the repository root, with the legacy API already listening):

    python tests/golden/capture.py
    python tests/golden/capture.py --base-url http://127.0.0.1:8001

The forecast golden is deliberately captured twice:

* ``forecast.json``          - a live Open-Meteo request (nondeterministic).
* ``forecast-fallback.json`` - the deterministic offline clear-sky fallback,
  forced by making the weather HTTP call raise inside the same service code.

See ``README.md`` in this directory for how to interpret them.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parents[1]
REQUESTS_DIR = HERE / "requests"
RESPONSES_DIR = HERE / "responses"
ERRORS_DIR = RESPONSES_DIR / "errors"
FIXTURE = HERE / "fixtures" / "sample-audit.csv"

ALGORITHM = "Gradient Boosting"

PREDICT_BODY = {
    "features": {
        "irradiation": 0.82,
        "ambient_temperature": 31.5,
        "module_temperature": None,
        "relative_humidity": 46.0,
        "cloud_cover": 18.0,
        "wind_speed": 12.0,
        "hour": 12,
    },
    "algorithm": ALGORITHM,
    "inverter_count": 4,
}

LOSS_BODY = {
    "actual_ac_power": 720.0,
    "features": {
        "irradiation": 0.82,
        "ambient_temperature": 31.5,
        "module_temperature": 50.0,
        "relative_humidity": 46.0,
        "cloud_cover": 18.0,
        "wind_speed": 12.0,
        "hour": 12,
    },
    "algorithm": ALGORITHM,
}


def write_json(path: Path, payload) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(payload, indent=2, ensure_ascii=False)
    path.write_text(text + "\n", encoding="utf-8")


def record(
    manifest: list[dict],
    name: str,
    method: str,
    url: str,
    response: requests.Response,
    *,
    notes: str | None = None,
) -> None:
    try:
        body = response.json()
    except ValueError:
        body = response.text

    target = ERRORS_DIR / f"{name}.json" if response.status_code >= 400 else RESPONSES_DIR / f"{name}.json"
    write_json(target, body)

    entry = {
        "name": name,
        "method": method,
        "url": url,
        "status": response.status_code,
        "contentType": response.headers.get("content-type", ""),
        "capturedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "file": target.relative_to(HERE).as_posix(),
    }
    if notes:
        entry["notes"] = notes
    manifest.append(entry)


def capture_http(base_url: str, manifest: list[dict]) -> None:
    base = base_url.rstrip("/")

    write_json(REQUESTS_DIR / "predict.json", PREDICT_BODY)
    record(
        manifest,
        "predict",
        "POST",
        f"{base}/api/predict",
        requests.post(f"{base}/api/predict", json=PREDICT_BODY, timeout=60),
        notes="module_temperature is null, so the ambient + 25 * irradiation fallback runs.",
    )

    write_json(REQUESTS_DIR / "loss-check.json", LOSS_BODY)
    record(
        manifest,
        "loss-check",
        "POST",
        f"{base}/api/loss-check",
        requests.post(f"{base}/api/loss-check", json=LOSS_BODY, timeout=60),
        notes="Chosen actual AC power lands in the WARNING performance-ratio band.",
    )

    demo_query = {"algorithm": ALGORITHM}
    write_json(REQUESTS_DIR / "demo-audit.json", demo_query)
    record(
        manifest,
        "demo-audit",
        "GET",
        f"{base}/api/demo-audit",
        requests.get(f"{base}/api/demo-audit", params=demo_query, timeout=300),
        notes="Bundled data/processed/test.csv, no plant filter.",
    )

    demo_plant_query = {"algorithm": ALGORITHM, "plant_id": 4136001}
    write_json(REQUESTS_DIR / "demo-audit-plant.json", demo_plant_query)
    record(
        manifest,
        "demo-audit-plant",
        "GET",
        f"{base}/api/demo-audit",
        requests.get(f"{base}/api/demo-audit", params=demo_plant_query, timeout=300),
        notes="Same dataset filtered to plant 4136001; available_plants narrows too.",
    )

    csv_query = {"algorithm": ALGORITHM}
    write_json(
        REQUESTS_DIR / "loss-audit-csv.json",
        {"form": csv_query, "file": "fixtures/sample-audit.csv"},
    )
    with FIXTURE.open("rb") as handle:
        record(
            manifest,
            "loss-audit-csv",
            "POST",
            f"{base}/api/loss-audit-csv",
            requests.post(
                f"{base}/api/loss-audit-csv",
                data=csv_query,
                files={"file": (FIXTURE.name, handle, "text/csv")},
                timeout=120,
            ),
            notes="3 inverters x 3 readings covering HEALTHY, WARNING and CRITICAL.",
        )

    forecast_query = {
        "latitude": 12.97,
        "longitude": 77.59,
        "days": 3,
        "inverter_count": 2,
        "algorithm": ALGORITHM,
    }
    write_json(REQUESTS_DIR / "forecast.json", forecast_query)
    record(
        manifest,
        "forecast",
        "GET",
        f"{base}/api/forecast",
        requests.get(f"{base}/api/forecast", params=forecast_query, timeout=120),
        notes="Live weather call; values change between captures. Compare structurally.",
    )

    record(
        manifest,
        "models",
        "GET",
        f"{base}/api/models",
        requests.get(f"{base}/api/models", timeout=60),
    )

    record(
        manifest,
        "health",
        "GET",
        f"{base}/api/health",
        requests.get(f"{base}/api/health", timeout=30),
    )

    invalid_predict = json.loads(json.dumps(PREDICT_BODY))
    invalid_predict["features"]["irradiation"] = 2.0
    write_json(REQUESTS_DIR / "predict-irradiation-out-of-range.json", invalid_predict)
    record(
        manifest,
        "predict-irradiation-out-of-range",
        "POST",
        f"{base}/api/predict",
        requests.post(f"{base}/api/predict", json=invalid_predict, timeout=60),
        notes="Legacy validation error shape (HTTP 422).",
    )


def capture_forecast_fallback(manifest: list[dict]) -> None:
    """Run the legacy fallback branch directly, with the weather HTTP call disabled."""
    from unittest.mock import patch

    sys.path.insert(0, str(REPO_ROOT))
    from backend.app.service import SolarMLService

    service = SolarMLService()
    with patch("backend.app.service.requests.get", side_effect=ConnectionError("golden capture: offline")):
        payload = service.get_live_forecast(
            latitude=12.97,
            longitude=77.59,
            days=3,
            inverter_count=2,
            algorithm=ALGORITHM,
        )

    write_json(RESPONSES_DIR / "forecast-fallback.json", payload)
    manifest.append(
        {
            "name": "forecast-fallback",
            "method": "in-process",
            "url": "backend.app.service.SolarMLService.get_live_forecast (weather call patched to fail)",
            "status": 0,
            "contentType": "application/json",
            "capturedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "file": "responses/forecast-fallback.json",
            "notes": "Deterministic by hour: dates move with the clock, values do not.",
        }
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base-url", default="http://127.0.0.1:8001")
    args = parser.parse_args()

    REQUESTS_DIR.mkdir(parents=True, exist_ok=True)
    RESPONSES_DIR.mkdir(parents=True, exist_ok=True)
    ERRORS_DIR.mkdir(parents=True, exist_ok=True)

    manifest: list[dict] = []
    capture_http(args.base_url, manifest)
    capture_forecast_fallback(manifest)
    manifest.sort(key=lambda item: item["name"])
    write_json(HERE / "manifest.json", manifest)

    for item in manifest:
        print(f"{item['status']:>3}  {item['name']:<32} -> {item['file']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
