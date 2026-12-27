import asyncio
import json
from datetime import datetime

import httpx

from shiniri_cli.blablalink import roledata
from shiniri_cli.gametime import WIB, game_day


def _costume(**over):
    return {
        "id": 130007,
        "resource_id": 19,
        "costume_index": 1,
        "is_hidden": False,
        **over,
    }


def _client(handler):
    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _with_list(store, rids):
    store.save_raw("nikke_list_en", [{"resource_id": r} for r in rids])


def _run(store, handler, **kw):
    async def go():
        async with _client(handler) as c:
            return await roledata.fetch_roledata(store, c, **kw)

    return asyncio.run(go())


def test_costume_entries_drops_hidden_and_malformed():
    good = _costume()
    data = {
        "character_costume_list": [
            good,
            _costume(is_hidden=True),
            _costume(id="x"),
            None,
        ]
    }
    assert roledata.costume_entries(data) == [good]


def test_image_path():
    assert (
        roledata.image_path({"resource_id": 19, "costume_index": 1})
        == "character/mi/mi_c019_01_s.webp"
    )


def test_resource_ids_unique_in_order(store):
    store.save_raw(
        "nikke_list_en",
        [
            {"resource_id": 20},
            {"resource_id": 19},
            {"resource_id": 20},
            {"resource_id": "x"},
        ],
    )
    assert roledata.resource_ids(store) == [20, 19]


def test_fetch_saves_missing_only(store):
    _with_list(store, [19, 20])
    store.save_raw(roledata.raw_name(19), {"have": 1})
    seen = []

    def handler(req):
        seen.append(str(req.url))
        return httpx.Response(200, json={"new": 1})

    line = _run(store, handler, force=False)
    assert len(seen) == 1
    assert line == "roledata new 1"
    assert store.load_raw("roledata/20") == {"new": 1}


def test_fetch_force_refetches_all(store):
    _with_list(store, [19, 20])
    store.save_raw(roledata.raw_name(19), {"have": 1})
    seen = []

    def handler(req):
        seen.append(req)
        return httpx.Response(200, json={"new": 1})

    line = _run(store, handler, force=True)
    assert len(seen) == 2
    assert line == "roledata new 1 · changed 1"
    assert (
        _run(store, handler, force=True) == "roledata new 0"
    )  # nothing differs: no "new"


def test_fetch_one_failure_does_not_abort(store):
    _with_list(store, [19, 20])

    def handler(req):
        # 19 is the one that 404s; its CDN path is obfuscated, so key on call order
        handler.n += 1
        return (
            httpx.Response(404)
            if handler.n == 1
            else httpx.Response(200, json={"ok": 1})
        )

    handler.n = 0
    line = _run(store, handler, force=False, limit=1)
    assert "failed 1" in line
    assert store.load_raw("roledata/19") is None
    assert store.load_raw("roledata/20") == {"ok": 1}


def test_needs_full_refresh(store):
    assert roledata.needs_full_refresh(store, "2026-11-23")
    store.mark("roledata")
    assert not roledata.needs_full_refresh(store, game_day(datetime.now(WIB)))
    assert roledata.needs_full_refresh(store, "1999-01-01")


def test_stamp_before_the_reset_counts_for_the_previous_game_day(store):
    at = datetime(2026, 12, 28, 1, 0, tzinfo=WIB)
    store.mark("roledata", at.astimezone().strftime("%Y-%m-%d %H:%M"))
    assert not roledata.needs_full_refresh(store, "2026-12-27")
    assert roledata.needs_full_refresh(store, "2026-12-28")


def test_failure_still_marks_the_day(store):
    # a file that keeps failing must not turn every hourly check into a full re-download
    _with_list(store, [19, 20])
    _run(store, lambda req: httpx.Response(404), force=True)
    assert not roledata.needs_full_refresh(store, game_day(datetime.now(WIB)))


def test_non_object_body_is_a_failure(store):
    _with_list(store, [19])
    line = _run(store, lambda req: httpx.Response(200, json=[]), force=False)
    assert "failed 1" in line and store.load_raw("roledata/19") is None


def test_costume_entries_ignores_a_non_object_file():
    assert roledata.costume_entries([]) == []
    assert roledata.costume_entries("x") == []


def _costume_banner(store, name, end="2999-01-01"):
    path = store.root / "data" / "banners.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(
            [
                {
                    "kind": "costume",
                    "resourceId": "19",
                    "name": "A",
                    "costume": name,
                    "start": "2026-12-03",
                    "end": end,
                }
            ]
        ),
        encoding="utf-8",
    )


def test_fetch_refetches_a_nikke_whose_costume_banner_is_not_in_roledata_yet(store):
    _with_list(store, [19])
    store.save_raw(
        roledata.raw_name(19),
        {"character_costume_list": [_costume(costume_name_locale="Old")]},
    )
    _costume_banner(store, "Veiled Peony")
    fresh = {
        "character_costume_list": [
            _costume(costume_name_locale="Old"),
            _costume(id=2, costume_index=2, costume_name_locale="Veiled Peony"),
        ]
    }
    line = _run(store, lambda req: httpx.Response(200, json=fresh), force=False)
    assert line == "roledata new 0 · changed 1"
    assert store.load_raw(roledata.raw_name(19)) == fresh


def test_fetch_skips_a_costume_banner_roledata_already_has(store):
    _with_list(store, [19])
    store.save_raw(
        roledata.raw_name(19),
        {"character_costume_list": [_costume(costume_name_locale="Veiled Peony")]},
    )
    _costume_banner(store, "Veiled Peony")
    seen = []
    _run(
        store, lambda req: seen.append(req) or httpx.Response(200, json={}), force=False
    )
    assert seen == []
