import asyncio
from datetime import timedelta

import pytest
from helpers import NOON, client_for, make_write, run_check

from shiniri_cli.watch import outpost
from shiniri_cli.watch.profile import check_once


@pytest.mark.parametrize(
    "fullness, last, text",
    [
        (0.79, None, None),
        (0.8, None, "Outpost 80% full. Claim it."),
        # 5% in an hour: the last 20% takes four
        (0.8, (3600, 0.75), "Outpost 80% full, about 4h 0m left. Claim it."),
        (0.875, (1800, 0.8125), "Outpost 87% full, about 1h 0m left. Claim it."),
        (0.8, (3600, 0.8), "Outpost 80% full. Claim it."),  # no rise
        (0.8, (3600, 0.9), "Outpost 80% full. Claim it."),  # claimed since
        (0.8, (8000, 0.1), "Outpost 80% full. Claim it."),  # reading too old
        (1, (3600, 0.95), "Outpost is full. Claim it."),
    ],
)
def test_outpost_message(fullness, last, text):
    at = 1_000_000.0
    prev = last and {"at": at - last[0], "fullness": last[1]}
    assert outpost.outpost_message(fullness, at, prev) == text


def outpost_client(fullness):
    return client_for(
        {
            "GetUserDailyContentsProgress": {
                "code": 0,
                "data": {
                    "daily_progress": [{"outpost_battle_storage_fullness": fullness}]
                },
            }
        }
    )


def test_outpost_reminds_every_hour_until_claimed(store, monkeypatch):
    sent = []
    monkeypatch.setattr(
        outpost.telegram, "notify", lambda st, t: sent.append(t) or True
    )
    lines = [
        asyncio.run(
            outpost.check_outpost(
                store, NOON + timedelta(hours=h), outpost_client(f), "42"
            )
        )
        for h, f in enumerate([0.75, 0.8125, 0.875, 0.01])
    ]
    assert sent == [
        "Outpost 81% full, about 3h 0m left. Claim it.",
        "Outpost 87% full, about 2h 0m left. Claim it.",
    ]
    assert lines == [
        "outpost: 75%",
        "outpost: 81% · reminded",
        "outpost: 87% · reminded",
        "outpost: 1%",
    ]


def test_outpost_failure_is_a_line_and_keeps_the_last_reading(store):
    store.mark("outpost", {"at": 1.0, "fullness": 0.5})
    c = client_for({"GetUserDailyContentsProgress": {"code": 5, "msg": "busy"}})
    assert asyncio.run(outpost.check_outpost(store, NOON, c, "42")) == (
        "outpost: GetUserDailyContentsProgress: busy"
    )
    assert store.state()["outpost"] == {"at": 1.0, "fullness": 0.5}


@pytest.mark.parametrize(
    "written, text", [(True, "outpost alerts are down"), (False, "Profile row is lost")]
)
def test_outpost_shares_the_daily_cookie_notice(store, monkeypatch, written, text):
    sent = []
    monkeypatch.setattr(
        outpost.telegram, "notify", lambda st, t: sent.append(t) or True
    )
    if written:
        run_check(store, NOON, 100, make_write([]))
    body = {"GetUserDailyContentsProgress": {"code": 300001, "msg": "game not login"}}
    for _ in range(2):
        asyncio.run(outpost.check_outpost(store, NOON, client_for(body), "42"))
    asyncio.run(check_once(store, NOON, client_for(body), "42", make_write([])))
    assert len(sent) == 1 and text in sent[0]
