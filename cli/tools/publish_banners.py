"""Dev-only: merge data/banners.json into ui/public/banners.json for committing.

Run from cli/ after `banners` in the shell: `uv run python tools/publish_banners.py`. The site reads the
unit, costume and window of each banner; where an entry came from stays in data/. Not part of shiniri_cli,
and `watch` never imports it."""

from pathlib import Path

from shiniri_cli.content.publish import publish_banners as publish
from shiniri_cli.store import Store

ROOT = Path(__file__).resolve().parents[1]  # the cli/ folder
OUT = Path(__file__).resolve().parents[2] / "ui" / "public" / "banners.json"


def main() -> None:
    print(f"{publish(Store(ROOT), OUT)} banners written")


if __name__ == "__main__":
    main()
