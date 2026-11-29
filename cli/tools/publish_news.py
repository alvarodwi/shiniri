"""Dev-only: export the stored patch notes and developer's notes to ui/public/news/ for committing.

Run from cli/ after `news` in the shell: `uv run python tools/publish_news.py [--force]`. Writes
<content id>.md for each note not there yet (--force rewrites them) and rebuilds index.json from every stored
note. Never deletes a file. Not part of shiniri_cli, and `watch` never imports it."""

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path

from shiniri_cli import news
from shiniri_cli.store import Store, atomic_write

ROOT = Path(__file__).resolve().parents[1]  # the cli/ folder
NEWS_ROOT = Path(__file__).resolve().parents[2] / "ui" / "public" / "news"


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


def publish(store: Store, out: Path, *, force: bool = False) -> tuple[int, int]:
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


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--force", action="store_true", help="rewrite existing notes")
    args = parser.parse_args()
    written, total = publish(Store(ROOT), NEWS_ROOT, force=args.force)
    print(f"{written} written, {total} in the index")


if __name__ == "__main__":
    main()
