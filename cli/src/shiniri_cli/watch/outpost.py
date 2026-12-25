"""The outpost storage alert."""

from datetime import datetime

import httpx

from ..blablalink.fetch import AuthError
from ..gametime import game_day
from ..store import Store
from . import telegram
from .profile import ProfileError, _tell_cookie, fetch_daily, load_guard

OUTPOST_ALERT = 0.8  # storage fullness that starts the hourly Telegram message
OUTPOST_KEY = (
    "outpost"  # state.json: the last reading, {"at": unix seconds, "fullness": 0..1}
)
MAX_READING_GAP = (
    2 * 3600
)  # an older reading may have a claim in between, so it gives no rate


def outpost_message(fullness: float, at: float, last: dict | None) -> str | None:
    """The alert at `at` (unix seconds), None below the threshold. The time left comes from the rise since
    the `last` reading, and is left out when that gives no usable rate."""
    if fullness < OUTPOST_ALERT:
        return None
    if fullness >= 1:
        return "Outpost is full. Claim it."
    left = ""
    if last:
        gap, rise = at - last["at"], fullness - last["fullness"]
        if 0 < gap <= MAX_READING_GAP and rise > 0:
            hours, minutes = divmod(round((1 - fullness) * gap / rise / 60), 60)
            left = f", about {hours}h {minutes}m left"
    return f"Outpost {int(fullness * 100)}% full{left}. Claim it."


async def check_outpost(
    store: Store, now: datetime, client: httpx.AsyncClient, openid: str
) -> str:
    """One hourly outpost check, its own fetch because `check_once` stops once the day is written.
    Messages every check from the threshold until claimed. Returns the log line."""
    try:
        fullness = (await fetch_daily(client, openid))[
            "outpost_battle_storage_fullness"
        ]
    except AuthError as e:
        day = game_day(now)
        _tell_cookie(store, day, load_guard(store, day), e)
        return f"outpost: cookie rejected: {e}"
    except ProfileError as e:
        return f"outpost: {e}"
    at = now.timestamp()
    line = f"outpost: {int(fullness * 100)}%"
    if text := outpost_message(fullness, at, store.state().get(OUTPOST_KEY)):
        line += " · reminded" if telegram.notify(store, text) else " · send failed"
    store.mark(OUTPOST_KEY, {"at": at, "fullness": fullness})
    return line
