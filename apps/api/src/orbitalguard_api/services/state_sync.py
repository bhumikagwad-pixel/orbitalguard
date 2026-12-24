"""Optional Supabase Storage sync for ephemeral SQLite databases on serverless hosts."""

from __future__ import annotations

import os
from pathlib import Path

import httpx
from sqlalchemy import text

from orbitalguard_api.config import get_settings
from orbitalguard_api.db.session import get_engine

_BUCKET = "orbitalguard-state"
_OBJECT = "orbitalguard_local.db"


def _sqlite_path() -> Path | None:
    settings = get_settings()
    if not os.getenv("VERCEL"):
        return None
    if not settings.database_url.startswith("sqlite"):
        return None
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    # Strip sqlite+pysqlite:/// prefix
    raw = settings.database_url.split("///", 1)[-1]
    return Path("/" + raw.lstrip("/")) if settings.database_url.startswith("sqlite+pysqlite:////") else Path(raw)


def _headers() -> dict[str, str]:
    key = get_settings().supabase_service_role_key
    headers = {"apikey": key}
    if key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {key}"
    return headers


def pull_sqlite_snapshot() -> bool:
    """Download shared SQLite snapshot from Supabase Storage if available."""
    db_path = _sqlite_path()
    if db_path is None:
        return False

    settings = get_settings()
    url = f"{settings.supabase_url.rstrip('/')}/storage/v1/object/{_BUCKET}/{_OBJECT}"
    try:
        resp = httpx.get(url, headers=_headers(), timeout=2.5)
        if resp.status_code != 200 or not resp.content:
            return False
        get_engine(settings.database_url).dispose()
        db_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = db_path.with_suffix(".db.tmp")
        tmp_path.write_bytes(resp.content)
        tmp_path.replace(db_path)
        return True
    except Exception:
        return False


def push_sqlite_snapshot() -> bool:
    """Upload current SQLite snapshot to Supabase Storage (best-effort)."""
    db_path = _sqlite_path()
    if db_path is None or not db_path.exists():
        return False

    settings = get_settings()
    try:
        engine = get_engine(settings.database_url)
        with engine.begin() as conn:
            conn.execute(text("PRAGMA wal_checkpoint(TRUNCATE)"))
    except Exception:
        pass

    try:
        payload = db_path.read_bytes()
        base = settings.supabase_url.rstrip("/")
        obj_url = f"{base}/storage/v1/object/{_BUCKET}/{_OBJECT}"
        headers = {**_headers(), "x-upsert": "true", "Content-Type": "application/octet-stream"}
        resp = httpx.post(obj_url, headers=headers, content=payload, timeout=3.0)
        if resp.status_code in (400, 404):
            httpx.post(
                f"{base}/storage/v1/bucket",
                headers={**_headers(), "Content-Type": "application/json"},
                json={"id": _BUCKET, "name": _BUCKET, "public": False},
                timeout=2.0,
            )
            resp = httpx.post(obj_url, headers=headers, content=payload, timeout=3.0)
        return 200 <= resp.status_code < 300
    except Exception:
        return False
