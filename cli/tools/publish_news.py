"""Dev-only: export the stored patch notes and developer's notes to ui/public/news/ for committing.

Run from cli/ after `news` in the shell: `uv run python tools/publish_news.py [--force]`. Writes
<content id>.md for each note not there yet (--force rewrites them) and rebuilds index.json from every stored
note. Never deletes a file. Not part of shiniri_cli, and `watch` never imports it."""

import argparse
from pathlib import Path

from shiniri_cli.content.publish import entry  # noqa: F401
from shiniri_cli.content.publish import publish_news as publish
from shiniri_cli.store import Store

ROOT = Path(__file__).resolve().parents[1]  # the cli/ folder
NEWS_ROOT = Path(__file__).resolve().parents[2] / "ui" / "public" / "news"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--force", action="store_true", help="rewrite existing notes")
    args = parser.parse_args()
    written, total = publish(Store(ROOT), NEWS_ROOT, force=args.force)
    print(f"{written} written, {total} in the index")


if __name__ == "__main__":
    main()
