from datetime import UTC, datetime

from shiniri_cli.gametime import game_day, wib_timestamp


def test_game_day_rolls_at_3am_wib():
    assert (
        game_day(datetime(2026, 11, 20, 19, 59, tzinfo=UTC)) == "2026-11-20"
    )  # 02:59 WIB on the 21st
    assert (
        game_day(datetime(2026, 11, 20, 20, 0, tzinfo=UTC)) == "2026-11-21"
    )  # 03:00 WIB


def test_wib_timestamp():
    assert (
        wib_timestamp(datetime(2026, 11, 19, 7, 8, 32, tzinfo=UTC))
        == "2026-11-19 14:08:32"
    )
