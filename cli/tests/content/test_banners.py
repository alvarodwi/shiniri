import asyncio
import json

import httpx
import pytest

from shiniri_cli.content import banners
from shiniri_cli.gametime import unix_game_day

# 2026-11-19 03:00 UTC to 2026-12-02 19:59:59 UTC: the game day runs 20:00 to 19:59:59 UTC.
START, END = "1795057200", "1796241599"


def gacha(*chars, start=START, end=END, type_="PickupGachaEvent"):
    return {
        "type": type_,
        "name": "Limited-Time Recruitment",
        "start_time": start,
        "end_time": end,
        "characters": [{"name": n, "resource_id": r} for n, r in chars],
    }


def skin(type_="BoxGachaEvent", rid="330", costume="Naked King", start=START, end=END):
    return {
        "type": type_,
        "resource_id": rid,
        "costume_name": costume,
        "costume_index": 1,
        "start_time": start,
        "end_time": end,
    }


def calendar(chars=(), skins=()):
    return {
        "character_gacha": {"items": list(chars)},
        "skin_gacha": {"items": list(skins)},
        "arena": {
            "items": [
                {"type": "ArenaRookieSeason", "start_time": START, "end_time": END}
            ]
        },
    }


def test_game_day_follows_the_20_utc_reset():
    assert unix_game_day(START) == "2026-11-19"
    assert unix_game_day(END) == "2026-12-02"
    assert (
        unix_game_day("1796241600") == "2026-12-03"
    )  # 20:00:00 UTC, the next game day starts


def test_calendar_keeps_banners_and_every_costume_with_its_type(store):
    cal = calendar(
        chars=[gacha(("Crown", "330"), ("Anis", "50"))],
        skins=[
            skin(),
            skin(type_="EventPass", costume="Hidden Badge", rid="330"),
            skin(type_="LoginEvent", costume="Made Up", rid="330"),
            skin(type_="LoginEvent", costume=None, rid="330"),  # no name: skipped
            skin(type_="SeasonPass", costume="Dear Grace", rid=""),  # no id: skipped
        ],
    )
    got = banners.from_calendar(cal, banners.names_by_id(store))
    assert [
        (e["kind"], e["resourceId"], e.get("costume"), e.get("type")) for e in got
    ] == [
        ("nikke", "330", None, None),
        ("nikke", "50", None, None),
        ("costume", "330", "Naked King", "BoxGachaEvent"),
        ("costume", "330", "Hidden Badge", "EventPass"),
        ("costume", "330", "Made Up", "LoginEvent"),
    ]


def test_an_empty_or_odd_calendar_gives_nothing():
    assert banners.from_calendar({}, {}) == []
    assert banners.from_calendar({"character_gacha": None}, {}) == []


def entry(
    rid="330",
    start="2026-11-19",
    end="2026-12-02",
    kind="nikke",
    costume=None,
    source="calendar",
):
    e = {
        "kind": kind,
        "resourceId": rid,
        "name": "Crown",
        "start": start,
        "end": end,
        "source": source,
    }
    if costume:
        e["costume"] = costume
    return e


def test_merge_adds_new_and_never_rewrites():
    stored = [entry(source="summary")]
    merged, added = banners.merge(stored, [entry(end="2026-12-03"), entry(rid="17")])
    assert added == 1
    assert [e["resourceId"] for e in merged] == ["17", "330"]
    assert (
        stored[0] in merged and merged[0]["end"] == "2026-12-02"
    )  # the stored one stays as it was


def test_merge_keeps_a_rerun_apart_and_drops_an_overlapping_copy():
    stored = [entry(start="2026-01-01", end="2026-01-14")]
    merged, added = banners.merge(
        stored, [entry(start="2026-11-19"), entry(start="2026-01-02", end="2026-01-15")]
    )
    assert (
        added == 1
    )  # the later run is a rerun; the one-day-off copy of the first is the same banner
    assert [e["start"] for e in merged] == ["2026-01-01", "2026-11-19"]


def test_merge_costume_and_nikke_banners_do_not_collide():
    merged, added = banners.merge(
        [entry()], [entry(kind="costume", costume="Naked King")]
    )
    assert added == 1 and len(merged) == 2


def test_merge_never_rewrites_an_old_costume_entry_with_a_typed_one():
    old = entry(kind="costume", costume="Naked King")  # stored before `type` existed
    merged, added = banners.merge(
        [old], [entry(kind="costume", costume="Naked King") | {"type": "BoxGachaEvent"}]
    )
    assert added == 0 and merged == [old] and "type" not in merged[0]


def fake_client(payload, status=200):
    def handler(request):
        assert request.url.path.endswith("/Dynamics/GetCalendarDetail")
        return httpx.Response(status, json=payload)

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def run_update(store, payload, status=200):
    async with fake_client(payload, status) as client:
        return await banners.update(store, client)


def test_update_stores_and_a_second_run_adds_nothing(store):
    payload = {"code": 0, "data": calendar(chars=[gacha(("Crown", "330"))])}
    assert asyncio.run(run_update(store, payload)) == 1
    assert asyncio.run(run_update(store, payload)) == 0
    saved = json.loads(
        (store.root / "data" / "banners.json").read_text(encoding="utf-8")
    )
    assert [e["name"] for e in saved] == ["Crown"]


def test_a_failed_fetch_raises_and_keeps_the_file(store):
    with pytest.raises(ValueError):
        asyncio.run(run_update(store, {"code": 1, "msg": "nope"}))
    with pytest.raises(ValueError):
        asyncio.run(run_update(store, {}, status=500))
    assert not (store.root / "data" / "banners.json").exists()
