"""Writes the site's content files (banners.json, news/) from the stored data, for `watch` and tools/."""

import json
from datetime import UTC, datetime
from pathlib import Path

from ..store import Store, atomic_write
from . import news
from .banners import merge

FIELDS = ("kind", "resourceId", "name", "costume", "start", "end")


def _nikke_rows(path: Path) -> list[dict]:
    """The NIKKE banners of a banners file; [] when it doesn't exist. Costumes stay in data/banners.json (the
    roledata nudge reads them) but are no site banner."""
    rows = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return [e for e in rows if e.get("kind") == "nikke"]


def publish_banners(store: Store, out: Path) -> int:
    """How many banners the file holds now. Nothing is written when there is no data/banners.json."""
    path = store.root / "data" / "banners.json"
    # No data file means nothing was ever fetched; the committed file then stands as it is.
    if not path.exists() and not out.exists():
        raise FileNotFoundError(
            "no data/banners.json: run `banners` in the shell first"
        )
    found = [{k: e[k] for k in FIELDS if k in e} for e in _nikke_rows(path)]
    # The committed file holds banners the data file never had (the summary backfill), so it is merged
    # into, never replaced.
    rows, _ = merge(_nikke_rows(out), found)
    atomic_write(out, json.dumps(rows, indent=1, ensure_ascii=False) + "\n")
    return len(rows)


def entry(article: dict) -> dict | None:
    """The index row of a patch note or developer's note; None for any other article."""
    if day := news.update_date(article):
        kind = "patch"
    elif day := news.dev_note_month(article):
        kind = "dev"
    else:
        return None
    published = datetime.fromtimestamp(int(article["pub_timestamp"]), UTC)
    return {
        "id": article["content_id"],
        "title": " ".join(article["title"].split()),
        "kind": kind,
        "date": day.isoformat(),
        "published": published.isoformat(timespec="seconds"),
    }


def publish_news(store: Store, out: Path, *, force: bool = False) -> tuple[int, int]:
    """(notes written, notes in the index)."""
    rows, written = [], 0
    for article in news.stored_articles(store):
        if (row := entry(article)) is None:
            continue
        rows.append((article, row))
        path = out / f"{row['id']}.md"
        if force or not path.exists():
            atomic_write(path, news.markdown(article))
            written += 1
    rows.sort(key=lambda r: (r[1]["date"], r[1]["published"]), reverse=True)
    atomic_write(
        out / "index.json",
        json.dumps([r for _, r in rows], indent=1, ensure_ascii=False) + "\n",
    )
    return written, len(rows)


def _patch_rows(path: Path) -> list[dict]:
    rows = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    return [r for r in rows if r["kind"] == "patch"]


def publish_all(store: Store, dest: Path) -> tuple[int, int, list[dict], list[dict]]:
    """Write banners.json and news/ under `dest` (a ui/public); (new banners, new notes, the new NIKKE entries,
    the patch notes the index gains)."""
    out = dest / "banners.json"
    before = _nikke_rows(out)
    seen = {e["resourceId"] for e in before}
    after = publish_banners(store, out)
    fresh = [e for e in _nikke_rows(out) if e["resourceId"] not in seen]
    index = dest / "news" / "index.json"
    listed = {r["id"] for r in _patch_rows(index)}
    written, _ = publish_news(store, dest / "news")
    patches = [r for r in _patch_rows(index) if r["id"] not in listed]
    return after - len(before), written, fresh, patches
