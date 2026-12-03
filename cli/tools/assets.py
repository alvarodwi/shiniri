"""Dev-only: cache Nikke and costume images as webp in ui/public/img/ for committing. See shiniri_cli/assets.py."""

import asyncio
import sys

from shiniri_cli.assets import main_async

if __name__ == "__main__":
    sys.exit(asyncio.run(main_async()))
