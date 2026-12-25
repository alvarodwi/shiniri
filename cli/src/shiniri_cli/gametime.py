"""The game day and the owner's clock."""

from datetime import UTC, datetime, timedelta, timezone

WIB = timezone(timedelta(hours=7))  # fixed offset, no DST; never the machine's zone
RESET = timedelta(hours=3)  # the game day starts at 03:00 WIB


def game_day(now: datetime) -> str:
    return (now.astimezone(WIB) - RESET).date().isoformat()


def unix_game_day(ts: str | int) -> str:
    """The game day (reset at 20:00 UTC) of a unix time."""
    return (
        (datetime.fromtimestamp(int(ts), UTC) + timedelta(hours=4)).date().isoformat()
    )


def wib_timestamp(now: datetime) -> str:
    return now.astimezone(WIB).strftime("%Y-%m-%d %H:%M:%S")
