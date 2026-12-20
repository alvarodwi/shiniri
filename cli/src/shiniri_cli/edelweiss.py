"""Push the raw Union Raid files to Edelweiss, the union's site. Missing config turns it off."""

import hashlib
import json
import os

import httpx

from .store import Store, atomic_write

REFERENCE = ("raid_list", "character_id_map", "nikke_list_en")
STATE_KEY = "edelweiss"


def load_config(store: Store) -> tuple[str, str] | None:
    """(url, token) from env or config/edelweiss.json, else None."""
    cfg = {}
    path = store.config_dir / "edelweiss.json"
    if path.exists():
        cfg = json.loads(path.read_text(encoding="utf-8"))
    url = os.environ.get("EDELWEISS_URL") or cfg.get("url")
    token = os.environ.get("EDELWEISS_INGEST_TOKEN") or cfg.get("token")
    return (url, token) if url and token else None


def _files(store: Store) -> list[tuple[str, str, str]]:
    """(state key, endpoint, log name) in contract order: reference files, then seasons oldest first."""
    out = [
        (f"{n}.json", f"files/{n}", n)
        for n in REFERENCE
        if (store.raw_dir / f"{n}.json").exists()
    ]
    seasons = sorted(
        (p for p in (store.raw_dir / "union").glob("*.json") if p.stem.isdigit()),
        key=lambda p: int(p.stem),
    )
    return out + [(f"union/{p.name}", f"seasons/{p.stem}", p.stem) for p in seasons]


def push(store: Store, http: httpx.Client, url: str, token: str) -> str:
    """PUT each file changed since its last 204; one log line. Stops at the first failure, never raises."""
    pushed, failure = [], ""
    try:
        state = store.state()
        hashes = state.get(STATE_KEY, {})
        for key, endpoint, name in _files(store):
            body = (store.raw_dir / key).read_bytes()
            digest = hashlib.sha256(body).hexdigest()
            if hashes.get(key) == digest:
                continue
            try:
                r = http.put(
                    f"{url.rstrip('/')}/api/ingest/{endpoint}",
                    content=body,
                    headers={
                        "Authorization": f"Bearer {token}",
                        "Content-Type": "application/json",
                    },
                    timeout=60,
                )
            except httpx.HTTPError as e:  # the message never holds headers
                failure = f"{type(e).__name__} on {name}"
                break
            if r.status_code != 204:
                failure = f"{r.status_code} on {name}"
                break
            hashes[key] = digest
            # saved per file, so a later failure keeps what already landed
            state = {**store.state(), STATE_KEY: hashes}
            atomic_write(store.root / "data" / "state.json", json.dumps(state))
            pushed.append(name)
    except Exception as e:  # unreadable state or file  # noqa: BLE001
        failure = f"{type(e).__name__}"
    parts = [f"pushed {len(pushed)} ({', '.join(pushed)})"] if pushed else []
    parts += [failure] if failure else []
    return "edelweiss: " + (" · ".join(parts) or "up to date")
