"""The `shiniri-cli` entry point: the shell, or `watch`."""

import signal
import sys
from pathlib import Path

from .shell.app import main
from .store import Store
from .watch import loop


def _interrupt(signum, frame):
    raise KeyboardInterrupt


def run() -> None:
    """`uv run shiniri-cli [watch]` entry point. Data lives in `cli/`, two levels above src/shiniri_cli/."""
    root = Path(__file__).resolve().parents[2]
    if sys.argv[1:] == ["watch"]:
        signal.signal(
            signal.SIGTERM, _interrupt
        )  # stop.sh sends SIGTERM; make it log "stopped" like Ctrl+C
        loop.watch(Store(root))
    else:
        main(root)
