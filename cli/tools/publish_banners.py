"""Dev-only: merge data/banners.json into ui/public/banners.json for committing.

Run from cli/ after `banners` in the shell: `uv run python tools/publish_banners.py`. The site reads the
unit, costume and window of each banner; where an entry came from stays in data/. Not part of shiniri_cli,
and `watch` never imports it."""

import json
from pathlib import Path

from shiniri_cli.banners import merge
from shiniri_cli.store import Store, atomic_write

ROOT = Path(__file__).resolve().parents[1]  # the cli/ folder
OUT = Path(__file__).resolve().parents[2] / "ui" / "public" / "banners.json"
FIELDS = ("kind", "resourceId", "name", "costume", "start", "end")


def publish(store: Store, out: Path) -> int:
    """How many banners the file holds now. Nothing is written when there is no data/banners.json."""
    path = store.root / "data" / "banners.json"
    if not path.exists():
        raise FileNotFoundError("no data/banners.json: run `banners` in the shell first")
    found = [{k: e[k] for k in FIELDS if k in e} for e in json.loads(path.read_text(encoding="utf-8"))]
    # The committed file holds banners the data file never had (the summary backfill), so it is merged
    # into, never replaced.
    stored = json.loads(out.read_text(encoding="utf-8")) if out.exists() else []
    rows, _ = merge(stored, found)
    atomic_write(out, json.dumps(rows, indent=1, ensure_ascii=False) + "\n")
    return len(rows)


def main() -> None:
    print(f"{publish(Store(ROOT), OUT)} banners written")


if __name__ == "__main__":
    main()
