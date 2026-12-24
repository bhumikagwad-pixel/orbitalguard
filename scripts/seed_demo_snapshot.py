"""Populate OrbitalGuard with a reproducible demo catalog, watchlist, alert rule, and run."""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "packages" / "orbitalguard_core" / "src"))
sys.path.insert(0, str(ROOT / "apps" / "api" / "src"))

from orbitalguard_api.services.demo_seed import build_demo_dataset, seed_direct_db  # noqa: E402


def seed_via_api(api_url: str) -> str:
    omm_json, cdm_json = build_demo_dataset()
    with httpx.Client(base_url=api_url, timeout=30.0) as client:
        up = client.post(
            "/api/v1/catalog/ingest/upload",
            files={
                "file": ("demo_catalog.json", omm_json.encode("utf-8"), "application/json"),
                "covariance_file": ("demo_cdm.json", cdm_json.encode("utf-8"), "application/json"),
            },
            data={"source_name": "orbitalguard_demo_snapshot"},
        )
        up.raise_for_status()
        source_id = up.json()["id"]

        wls = client.get("/api/v1/watchlists").json()["items"]
        existing_wl = next((w for w in wls if w["name"] == "OrbitalGuard Demo Fleet"), None)
        if existing_wl:
            watchlist_id = existing_wl["id"]
        else:
            wl = client.post(
                "/api/v1/watchlists",
                json={
                    "name": "OrbitalGuard Demo Fleet",
                    "description": "Watched commercial payloads (6-digit + ISS demo)",
                    "norad_ids": [100001, 25544],
                },
            )
            wl.raise_for_status()
            watchlist_id = wl.json()["id"]

        rules = client.get("/api/v1/alert-rules").json()["items"]
        if not any(r["name"] == "Critical Conjunction Triage" for r in rules):
            client.post(
                "/api/v1/alert-rules",
                json={
                    "name": "Critical Conjunction Triage",
                    "watchlist_id": watchlist_id,
                    "min_priority_score": 50.0,
                    "max_miss_distance_km": 10.0,
                    "trigger_on_stale": True,
                },
            ).raise_for_status()

        run_resp = client.post(
            "/api/v1/runs",
            json={
                "source_id": source_id,
                "watchlist_id": watchlist_id,
                "start_time_utc": "2026-12-07T12:00:00Z",
                "horizon_hours": 2.0,
                "step_seconds": 60,
                "threshold_km": 25.0,
            },
        )
        run_resp.raise_for_status()
        run_id = str(run_resp.json()["run_id"])

        for _ in range(60):
            r = client.get(f"/api/v1/runs/{run_id}").json()
            if r["status"] in ("COMPLETED", "FAILED"):
                print(
                    f"Seeded via API: run_id={run_id} status={r['status']} "
                    f"events={r['event_count']}"
                )
                return run_id
            time.sleep(0.5)
        raise TimeoutError(f"Seeded run {run_id} did not finish within 30s")


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed OrbitalGuard demo snapshot and run.")
    parser.add_argument("--api-url", default="http://localhost:8000")
    parser.add_argument("--direct-db", action="store_true")
    args = parser.parse_args()

    if args.direct_db:
        run_id = seed_direct_db()
        print(f"Seeded direct DB: run_id={run_id}")
        return

    try:
        with httpx.Client(timeout=2.0) as client:
            if client.get(f"{args.api_url}/healthz").status_code == 200:
                seed_via_api(args.api_url)
                return
    except Exception:
        pass

    run_id = seed_direct_db()
    print(f"Seeded direct DB: run_id={run_id}")


if __name__ == "__main__":
    main()
