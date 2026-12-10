#!/usr/bin/env python3
"""Execute the golden fixtures against a running /api/v2 and compare the result.

This is the executable half of the golden guard: it calls the real ASP.NET Core
API (which in turn calls the real Python inference service), projects the
responses with the same canonicalisers the v1/v2 parity harness uses, and
compares them with the recorded v1 baselines in ``tests/golden/responses``.

Usage (Python service on 8001 and API on 8000 already running):

    python tests/golden/verify.py
    python tests/golden/verify.py --base http://127.0.0.1:8000

What is compared:

* ``predict``, ``loss-check``, ``demo-audit``, ``demo-audit-plant``,
  ``loss-audit-csv`` and ``models`` are deterministic and compared numerically
  (tolerance 1e-6, same as parity).
* ``forecast`` may hit the live weather provider, so it is compared
  structurally: source, location, algorithm, day/hour counts, ordering and the
  internal per-inverter x count arithmetic.
* ``health`` is compared after mapping Python algorithm names to ids.
* the out-of-range request is a 400 ``application/problem+json`` with a
  non-empty ``errors`` map naming the irradiation field.

Exit code 0 means every fixture matched; any mismatch prints a path and exits 1.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

import requests

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "parity"))

from parity import (  # noqa: E402  (path is set above)
    CANONICALIZERS,
    DETERMINISTIC,
    GOLDEN,
    algorithm_id,
    check_forecast_structure,
    compare,
    fetch_v2,
    load_json,
    weather_to_v2,
)

HEALTH_GOLDEN = GOLDEN / "responses" / "health.json"
FORECAST_GOLDEN = GOLDEN / "responses" / "forecast.json"
ERROR_REQUEST = GOLDEN / "requests" / "predict-irradiation-out-of-range.json"


def canon_health(side: str, value: dict[str, Any]) -> dict[str, Any]:
    """Project v1 snake_case and v2 camelCase health payloads to one shape.

    The version is deliberately omitted: v1 reports ``1.0.0`` and v2 reports
    ``2.0.0``, which is a contract version, not a drift signal.
    """
    if side == "v1":
        return {
            "status": value["status"],
            "modelsLoaded": value["models_loaded"],
            "defaultAlgorithm": algorithm_id(value["default_algorithm"]),
            "algorithmsAvailable": [algorithm_id(name) for name in value["algorithms_available"]],
        }

    return {
        "status": value["status"],
        "modelsLoaded": value["modelsLoaded"],
        "defaultAlgorithm": algorithm_id(value["defaultAlgorithm"]),
        "algorithmsAvailable": [algorithm_id(name) for name in value["algorithmsAvailable"]],
    }


def report(label: str, errors: list[str], warnings: list[str]) -> bool:
    status = "PASS" if not errors else "FAIL"
    print(f"[{status}] {label}")
    for line in errors:
        print(f"    ERROR {line}")
    for line in warnings:
        print(f"    note  {line}")
    return not errors


def check_health(session: requests.Session, base: str, errors: list[str]) -> None:
    response = session.get(f"{base}/api/v2/health", timeout=60)
    if response.status_code != 200:
        errors.append(f"GET /api/v2/health -> {response.status_code}: {response.text[:200]}")
        return

    golden = load_json(HEALTH_GOLDEN)
    expected = canon_health("v1", golden)
    actual = canon_health("v2", response.json())
    compare(expected, actual, "health", errors, [])


def check_error_fixture(session: requests.Session, base: str, errors: list[str]) -> None:
    request = load_json(ERROR_REQUEST)
    body = {
        "weather": weather_to_v2(request["features"]),
        "algorithm": request["algorithm"],
        "inverterCount": request["inverter_count"],
    }

    response = session.post(f"{base}/api/v2/predictions", json=body, timeout=60)
    if response.status_code != 400:
        errors.append(
            f"invalid prediction: expected 400, got {response.status_code}: {response.text[:200]}")
        return

    content_type = response.headers.get("Content-Type", "")
    if not content_type.startswith("application/problem+json"):
        errors.append(f"invalid prediction: content type {content_type!r}, expected application/problem+json")
        return

    try:
        problem = response.json()
    except ValueError:
        errors.append("invalid prediction: response is not JSON")
        return

    field_errors = problem.get("errors")
    if not isinstance(field_errors, dict) or not field_errors:
        errors.append(f"invalid prediction: missing non-empty errors map, got {problem!r}")
        return

    if not any("irradiation" in key.lower() for key in field_errors):
        errors.append(f"invalid prediction: errors map does not name irradiation: {sorted(field_errors)}")


def check_forecast(actual: dict[str, Any], errors: list[str]) -> None:
    expected = CANONICALIZERS["forecast"]("v1", load_json(FORECAST_GOLDEN))
    got = CANONICALIZERS["forecast"]("v2", actual)

    check_forecast_structure(expected, "golden.forecast", errors)
    check_forecast_structure(got, "forecast", errors)

    # The provider may legitimately fall back to clear-sky in CI (no network).
    if got["source"] not in ("open-meteo", "clear-sky-fallback"):
        errors.append(f"forecast.source: unexpected value {got['source']!r}")

    for key in ("timezone", "latitude", "longitude", "inverterCount", "algorithm"):
        if got[key] != expected[key]:
            errors.append(f"forecast.{key}: {got[key]!r} != golden {expected[key]!r}")

    if len(got["daily"]) != len(expected["daily"]):
        errors.append(f"forecast.daily: {len(got['daily'])} days != golden {len(expected['daily'])}")
    if len(got["hourly"]) != len(expected["hourly"]):
        errors.append(f"forecast.hourly: {len(got['hourly'])} rows != golden {len(expected['hourly'])}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:8000", help="ASP.NET Core API base URL")
    args = parser.parse_args()
    base = args.base.rstrip("/")

    print(f"golden verification against {base}")
    session = requests.Session()

    try:
        actual = fetch_v2(base, session)
    except Exception as error:  # noqa: BLE001 - report the failing call, do not traceback
        print(f"[FAIL] could not execute the golden fixtures: {error}")
        return 1

    all_errors: list[str] = []
    for capability in DETERMINISTIC:
        golden = load_json(GOLDEN / "responses" / f"{capability}.json")
        expected = CANONICALIZERS[capability]("v1", golden)
        got = CANONICALIZERS[capability]("v2", actual[capability])

        errors: list[str] = []
        warnings: list[str] = []
        compare(expected, got, capability, errors, warnings)
        report(capability, errors, warnings)
        all_errors.extend(errors)

    forecast_errors: list[str] = []
    check_forecast(actual["forecast"], forecast_errors)
    report("forecast", forecast_errors, [])
    all_errors.extend(forecast_errors)

    health_errors: list[str] = []
    check_health(session, base, health_errors)
    report("health", health_errors, [])
    all_errors.extend(health_errors)

    error_errors: list[str] = []
    check_error_fixture(session, base, error_errors)
    report("validation-error", error_errors, [])
    all_errors.extend(error_errors)

    print()
    if all_errors:
        print(f"FAILED: {len(all_errors)} golden difference(s)")
        return 1

    print(f"OK: {len(DETERMINISTIC) + 3} golden checks matched")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
