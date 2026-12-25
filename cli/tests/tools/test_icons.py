import asyncio
import json

import httpx
import icons
import pytest

from shiniri_cli.blablalink.fetch import cdn_url
from shiniri_cli.content.banners import URL


def reward(module, rid, name="", rtype=""):
    r = {"module": module, "resource_id": rid, "skin_index": "0"}
    return (
        r | ({"name": name} if name else {}) | ({"reward_type": rtype} if rtype else {})
    )


def calendar(*rewards):
    """A calendar answer with the rewards buried where an event keeps them, deep and uneven."""
    return {
        "code": 0,
        "data": {
            "activities": [{"detail": {"blocks": [{"rewards": list(rewards)}]}}],
            "other": {"x": 1},
        },
    }


def fake(payload, heads=None, status=200):
    """Serves the calendar on GET and a HEAD reply per URL: (status, content-type), or an exception to raise."""
    heads = heads or {}

    def handler(request):
        if request.method == "GET":
            assert str(request.url) == URL
            return httpx.Response(status, json=payload)
        got = heads.get(str(request.url), (200, "image/webp"))
        if isinstance(got, Exception):
            raise got
        return httpx.Response(got[0], headers={"content-type": got[1]})

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def go(root, payload, heads=None, status=200):
    async def main():
        async with fake(payload, heads, status) as client:
            return await icons.run(root, client)

    return asyncio.run(main())


def data(root, name="icons.json"):
    return root / "data" / name


def stored(root):
    return json.loads(data(root).read_text(encoding="utf-8"))


def by_key(root):
    return {(e["module"], e["resource_id"]): e for e in stored(root)}


def test_an_empty_store_ends_up_with_the_22_seeded_currencies(tmp_path):
    go(tmp_path, calendar())
    got = stored(tmp_path)
    ids = [e["resource_id"] for e in got]
    assert len(got) == 22
    assert {e["module"] for e in got} == {"material"}
    assert {e["name"] for e in got} == {""}
    assert {"im_1001", "im_3002", "im_6001", "im_9001"} <= set(ids)
    assert not {"im_1003", "im_3003"} & set(ids)


def test_a_reward_at_any_depth_becomes_an_entry_and_a_rerun_adds_nothing(tmp_path):
    cal = calendar(
        reward("material", "icn_consume_gold_r", "Credit Case", "Item"),
        reward("livewallpaper/si", "EventScene_x_01_si", "X", "LiveWallpaper"),
    )
    cal["data"]["top"] = reward(
        "consume", "icn_consume_selectbox", "Select Box", "Item"
    )
    go(tmp_path, cal)
    first = data(tmp_path).read_bytes()
    got = by_key(tmp_path)
    assert len(got) == 22 + 3
    e = got[("livewallpaper/si", "EventScene_x_01_si")]
    assert (e["name"], e["reward_type"]) == ("X", "LiveWallpaper")
    assert got[("consume", "icn_consume_selectbox")]["name"] == "Select Box"
    go(tmp_path, cal)
    assert data(tmp_path).read_bytes() == first


def test_an_id_stays_after_it_leaves_the_calendar(tmp_path):
    go(tmp_path, calendar(reward("material", "icn_event_a", "Event A", "Item")))
    go(tmp_path, calendar())
    assert by_key(tmp_path)[("material", "icn_event_a")]["name"] == "Event A"


def test_a_blank_name_is_filled_but_a_name_is_never_overwritten(tmp_path):
    go(
        tmp_path,
        calendar(reward("material", "im_3002", "Advanced Recruit Voucher", "Currency")),
    )
    got = by_key(tmp_path)[("material", "im_3002")]
    assert (got["name"], got["reward_type"]) == ("Advanced Recruit Voucher", "Currency")
    go(tmp_path, calendar(reward("material", "im_3002", "Renamed", "Item")))
    got = by_key(tmp_path)[("material", "im_3002")]
    assert (got["name"], got["reward_type"]) == ("Advanced Recruit Voucher", "Currency")


def test_the_same_id_under_two_modules_is_two_entries_and_a_repeat_is_one(tmp_path):
    same = reward("material", "icn_consume_selectbox", "Select Box", "Item")
    go(
        tmp_path,
        calendar(
            same, same, reward("consume", "icn_consume_selectbox", "Select Box", "Item")
        ),
    )
    got = [e for e in stored(tmp_path) if e["resource_id"] == "icn_consume_selectbox"]
    assert sorted(e["module"] for e in got) == ["consume", "material"]


def test_a_hand_edit_survives_a_rerun(tmp_path):
    go(tmp_path, calendar())
    entries = stored(tmp_path)
    entries.append({"module": "material", "resource_id": "icn_mine", "name": "Mine"})
    entries[0]["name"] = "Fixed by hand"
    data(tmp_path).write_text(json.dumps(entries), encoding="utf-8")
    go(tmp_path, calendar())
    got = by_key(tmp_path)
    assert got[("material", "icn_mine")]["name"] == "Mine"
    assert got[("material", entries[0]["resource_id"])]["name"] == "Fixed by hand"
    assert len(got) == 23


def head_url(module, rid):
    return cdn_url(f"icon/{module}/{rid}.webp")


def test_each_icon_is_checked_a_404_and_a_non_image_are_misses(tmp_path):
    heads = {
        head_url("material", "icn_gone"): (404, "application/xml"),
        head_url("material", "icn_page"): (200, "text/html"),
    }
    lines = go(
        tmp_path,
        calendar(
            reward("material", "icn_gone"),
            reward("material", "icn_page"),
            reward("material", "icn_ok"),
        ),
        heads,
    )
    got = by_key(tmp_path)

    def check(rid):
        return got[("material", rid)]["status"], got[("material", rid)]["found"]

    assert check("icn_gone") == (404, False)
    assert check("icn_page") == (200, False)
    assert check("icn_ok") == (200, True)
    assert check("im_1001") == (200, True)  # a seeded entry is checked too
    assert lines[0] == "25 entries, 3 new from the calendar, 23 found, 2 missing"


def test_a_network_error_on_one_entry_stops_nothing_and_keeps_its_old_status(tmp_path):
    go(tmp_path, calendar(reward("material", "icn_a"), reward("material", "icn_b")))
    heads = {
        head_url("material", "icn_a"): httpx.ConnectError("boom"),
        head_url("material", "icn_c"): httpx.ConnectError("boom"),
        head_url("material", "icn_b"): (404, "application/xml"),
    }
    lines = go(tmp_path, calendar(reward("material", "icn_c")), heads)
    got = by_key(tmp_path)
    assert (
        got[("material", "icn_a")]["status"],
        got[("material", "icn_a")]["found"],
    ) == (200, True)
    assert "status" not in got[("material", "icn_c")]
    assert got[("material", "icn_b")]["status"] == 404
    assert any("icn_a" in line and "ConnectError" in line for line in lines)


def test_a_hand_added_entry_gets_its_status_on_the_next_run(tmp_path):
    go(tmp_path, calendar())
    entries = stored(tmp_path) + [
        {"module": "material", "resource_id": "icn_mine", "name": ""}
    ]
    data(tmp_path).write_text(json.dumps(entries), encoding="utf-8")
    go(
        tmp_path,
        calendar(),
        {head_url("material", "icn_mine"): (404, "application/xml")},
    )
    got = by_key(tmp_path)[("material", "icn_mine")]
    assert (got["status"], got["found"]) == (404, False)


def test_the_sheet_has_one_tile_per_entry_with_its_cdn_url(tmp_path):
    go(
        tmp_path,
        calendar(
            reward("livewallpaper/si", "EventScene_x_01_si", "X <b>", "LiveWallpaper"),
            reward("material", "icn_gone"),
        ),
        {head_url("material", "icn_gone"): (404, "application/xml")},
    )
    page = data(tmp_path, "icons.html").read_text(encoding="utf-8")
    entries = stored(tmp_path)
    assert page.count("<figure") == len(entries) == 24
    for e in entries:
        assert f'src="{head_url(e["module"], e["resource_id"])}"' in page
    # the url the game's own page uses for im_3002, seen in a browser
    assert (
        "https://sg-tools-cdn.blablalink.com/ec-90/iz-23/e9f01fe8f19560d6129b8627e3416850.webp"
        in page
    )
    assert "X &lt;b&gt;" in page and "X <b>" not in page
    assert page.count('class="tile miss"') == 1
    assert "<script" not in page


@pytest.mark.parametrize(
    ("payload", "status"),
    [({"code": 1, "msg": "nope"}, 200), ({}, 500), ({"code": 0, "data": []}, 200)],
)
def test_a_bad_calendar_raises_and_leaves_the_files_as_they_were(
    tmp_path, payload, status
):
    with pytest.raises(ValueError):
        go(tmp_path, payload, status=status)
    assert not (
        tmp_path / "data"
    ).exists()  # the seed alone is never written as a fresh map
    go(tmp_path, calendar(reward("material", "icn_a", "A", "Item")))
    before = {n: data(tmp_path, n).read_bytes() for n in ("icons.json", "icons.html")}
    with pytest.raises(ValueError):
        go(tmp_path, payload, status=status)
    assert {n: data(tmp_path, n).read_bytes() for n in before} == before


def test_a_run_leaks_nothing_into_the_next_store(tmp_path):
    go(
        tmp_path / "a",
        calendar(reward("material", "im_3002", "Advanced Recruit Voucher", "Currency")),
    )
    go(tmp_path / "b", calendar())
    got = by_key(tmp_path / "b")[("material", "im_3002")]
    assert (got["name"], got["reward_type"]) == ("", "")
