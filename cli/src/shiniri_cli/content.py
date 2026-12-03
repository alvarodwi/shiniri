"""Writes the site's content files (banners.json, news/) from the stored data, for `watch` and tools/."""

import json
from datetime import UTC, datetime
from pathlib import Path

from . import news
from .banners import merge
from .store import Store, atomic_write

FIELDS = ("kind", "resourceId", "name", "costume", "type", "start", "end")


def publish_banners(store: Store, out: Path) -> int:
    """How many banners the file holds now. Nothing is written when there is no data/banners.json."""
    path = store.root / "data" / "banners.json"
    # No data file means nothing was ever fetched; the committed file then stands as it is.
    if not path.exists() and not out.exists():
        raise FileNotFoundError("no data/banners.json: run `banners` in the shell first")
    found = (
        [{k: e[k] for k in FIELDS if k in e} for e in json.loads(path.read_text(encoding="utf-8"))]
        if path.exists()
        else []
    )
    # The committed file holds banners the data file never had (the summary backfill), so it is merged
    # into, never replaced.
    stored = json.loads(out.read_text(encoding="utf-8")) if out.exists() else []
    rows, _ = merge(stored, found)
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


def publish_all(store: Store, dest: Path) -> tuple[int, int, list[dict]]:
    """Write banners.json and news/ under `dest` (a ui/public); (new banners, new notes, the new NIKKE and
    costume entries)."""
    out = dest / "banners.json"
    before = json.loads(out.read_text(encoding="utf-8")) if out.exists() else []
    key = lambda e: (e.get("kind"), e.get("resourceId"), e.get("costume"))  # noqa: E731
    seen = {key(e) for e in before}
    after = publish_banners(store, out)
    rows = json.loads(out.read_text(encoding="utf-8"))
    fresh = [e for e in rows if e.get("kind") in ("nikke", "costume") and key(e) not in seen]
    written, _ = publish_news(store, dest / "news")
    return after - len(before), written, fresh
