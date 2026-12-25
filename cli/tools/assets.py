"""Dev-only: cache Nikke, costume and boss images as webp in ui/public/img/ for committing. See shiniri_cli/content/assets.py."""

import argparse
import asyncio
import sys

from shiniri_cli.content.assets import KINDS, main_async


def parse(argv: list[str]) -> list[str]:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--only",
        action="append",
        choices=KINDS,
        help="one image kind; repeat for more; none = all",
    )
    return p.parse_args(argv).only or list(KINDS)


if __name__ == "__main__":
    sys.exit(asyncio.run(main_async(kinds=parse(sys.argv[1:]))))
