import asyncio
import json

import httpx
import pytest

from shiniri_cli import banners
from conftest import FakeSheets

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


def database(*units):
    """NikkeDatabase A:I: (name, manufacturer, resource id) per unit."""
    return FakeSheets(
        {
            "'NikkeDatabase'!A:I": [["nameCode", "nikke", "", "manufacturer", "", "", "", "", "resourceId"]]
            + [[i, n, "SSR", corp, "", "", "", "", rid] for i, (n, corp, rid) in enumerate(units)]
        }
    )


SHEET = database(("Crown", "PILGRIM", 330), ("Anis", "TETRA", 50), ("Ada Wong", "ABNORMAL", 840), ("Rei", "TETRA", 392))


def calendar(chars=(), skins=()):
    return {
        "character_gacha": {"items": list(chars)},
        "skin_gacha": {"items": list(skins)},
        "arena": {"items": [{"type": "ArenaRookieSeason", "start_time": START, "end_time": END}]},
    }


def test_game_day_follows_the_20_utc_reset():
    assert banners.game_day(START) == "2026-11-19"
    assert banners.game_day(END) == "2026-12-02"
    assert banners.game_day("1796241600") == "2026-12-03"  # 20:00:00 UTC, the next game day starts


def test_calendar_keeps_banners_and_costume_reruns_only():
    cal = calendar(
        chars=[gacha(("Crown", "330"), ("Anis", "50"))],
        skins=[skin(), skin(type_="SeasonPass", costume="Dear Grace", rid="17")],
    )
    assert banners.from_calendar(cal, banners.read_units(SHEET)[1]) == [
        {"kind": "nikke", "resourceId": "330", "name": "Crown", "start": "2026-11-19", "end": "2026-12-02", "source": "calendar"},
        {"kind": "nikke", "resourceId": "50", "name": "Anis", "start": "2026-11-19", "end": "2026-12-02", "source": "calendar"},
        {"kind": "costume", "resourceId": "330", "name": "Crown", "costume": "Naked King", "start": "2026-11-19", "end": "2026-12-02", "source": "calendar"},
    ]


def test_an_empty_or_odd_calendar_gives_nothing():
    assert banners.from_calendar({}, {}) == []
    assert banners.from_calendar({"character_gacha": None}, {}) == []


def entry(rid="330", start="2026-11-19", end="2026-12-02", kind="nikke", costume=None, source="calendar"):
    e = {"kind": kind, "resourceId": rid, "name": "Crown", "start": start, "end": end, "source": source}
    if costume:
        e["costume"] = costume
    return e


def test_merge_adds_new_and_never_rewrites():
    stored = [entry(source="summary")]
    merged, added = banners.merge(stored, [entry(end="2026-12-03"), entry(rid="17")])
    assert added == 1
    assert [e["resourceId"] for e in merged] == ["17", "330"]
    assert stored[0] in merged and merged[0]["end"] == "2026-12-02"  # the stored one stays as it was


def test_merge_keeps_a_rerun_apart_and_drops_an_overlapping_copy():
    stored = [entry(start="2026-01-01", end="2026-01-14")]
    merged, added = banners.merge(stored, [entry(start="2026-11-19"), entry(start="2026-01-02", end="2026-01-15")])
    assert added == 1  # the later run is a rerun; the one-day-off copy of the first is the same banner
    assert [e["start"] for e in merged] == ["2026-01-01", "2026-11-19"]


def test_merge_costume_and_nikke_banners_do_not_collide():
    merged, added = banners.merge([entry()], [entry(kind="costume", costume="Naked King")])
    assert added == 1 and len(merged) == 2


SUMMARY = """# Update on November 19 (2026-11-19)

## New Nikkes
| name | rarity | manufacturer | code | weapon | recruit type | start | end |
|---|---|---|---|---|---|---|---|
| Crown | SSR | Pilgrim | Iron | MG | Special Recruit | 2026-11-19 | 2026-12-03 |
| Anis | SSR | Elysion | Iron | AR | Free | 2026-11-19 | - |
| Ada wong | SSR | Abnormal | Fire | AR | Limited-Time Recruitment | 2026-11-19 | 2026-12-03 |
| Rei | SSR | Abnormal | Fire | MG | Limited-Time Recruitment | 2026-11-19 | 2026-12-03 |
| Crwon | SSR | Pilgrim | Iron | MG | Special Recruit | 2026-11-19 | 2026-12-03 |

## Costumes
| nikke | costume | new/rerun | how to get | start | end |
|---|---|---|---|---|---|
| Crown | Naked King | rerun | Costume Gacha | 2026-11-19 | 2026-12-03 |
| Anis | Santa | new | December Mission Pass | 2026-12-01 | 2026-12-31 |

## Events
none
"""


def write_summary(store):
    folder = store.root / "data" / "summaries"
    folder.mkdir(parents=True)
    (folder / "2026-11-19 Update on November 19.md").write_text(SUMMARY, encoding="utf-8")


def test_summaries_give_banners_by_the_database_name_with_the_end_one_day_earlier(store):
    write_summary(store)
    units, names = banners.read_units(SHEET)
    found, unresolved = banners.from_summaries(store, units, names)
    assert [(e["kind"], e["resourceId"], e["name"], e["start"], e["end"]) for e in found] == [
        ("nikke", "330", "Crown", "2026-11-19", "2026-12-02"),
        ("nikke", "840", "Ada Wong", "2026-11-19", "2026-12-02"),  # the case differs, the unit is the same
        ("costume", "330", "Crown", "2026-11-19", "2026-12-02"),
    ]
    assert found[2]["costume"] == "Naked King" and found[0]["source"] == "summary"
    # `Rei` in the note is Abnormal, the free `Rei` in the sheet is Tetra: a different unit
    assert unresolved == ["Crwon (closest: Crown)", "Rei (NikkeDatabase has a TETRA unit of that name)"]


def test_a_name_used_twice_in_the_database_finds_no_unit():
    units, names = banners.read_units(database(("Twin", "TETRA", 1), ("twin", "TETRA", 2), ("Solo", "TETRA", 3)))
    assert list(units) == ["solo"] and names["1"] == "Twin"


def test_no_summaries_folder_is_no_banners(store):
    assert banners.from_summaries(store, {}, {}) == ([], [])


def fake_client(payload, status=200):
    def handler(request):
        assert request.url.path.endswith("/Dynamics/GetCalendarDetail")
        return httpx.Response(status, json=payload)

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


async def run_update(store, payload, status=200):
    async with fake_client(payload, status) as client:
        return await banners.update(store, client, SHEET)


def test_update_stores_and_a_second_run_adds_nothing(store):
    payload = {"code": 0, "data": calendar(chars=[gacha(("Crown", "330"))])}
    assert asyncio.run(run_update(store, payload)) == (1, [])
    assert asyncio.run(run_update(store, payload)) == (0, [])
    saved = json.loads((store.root / "data" / "banners.json").read_text(encoding="utf-8"))
    assert [e["name"] for e in saved] == ["Crown"]


def test_a_failed_fetch_raises_and_keeps_the_file(store):
    with pytest.raises(ValueError):
        asyncio.run(run_update(store, {"code": 1, "msg": "nope"}))
    with pytest.raises(ValueError):
        asyncio.run(run_update(store, {}, status=500))
    assert not (store.root / "data" / "banners.json").exists()
