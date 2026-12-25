import copy
import json

from conftest import UNION_FIXTURE

from shiniri_cli.union.data import (
    boss_code,
    build_union,
    season_number,
    write_union_parsed,
)


def test_boss_code_and_season_number():
    assert boss_code("Black Smith H.S.T.A.") == "HSTA"
    assert boss_code("Obelisk Z.E.U.S.") == "ZEUS"
    assert season_number("1000046") == 46 and season_number(1000035) == 35


def test_build_union_hits(union):
    assert sorted(union.seasons) == [45, 46]
    s46 = [h for h in union.hits if h["season"] == 46]
    assert len(s46) == 11
    zeus = next(h for h in s46 if h["code"] == "ZEUS" and h["mode"] == "hard")
    assert (zeus["day"], zeus["mode"], zeus["boss_element"], zeus["damage"]) == (
        2,
        "hard",
        "Electronic",
        30_000_000_000,
    )
    assert zeus["squad"][0]["name"] == "Crown" and zeus["squad"][0]["element"] == "Iron"
    assert union.me == "a" and union.live is None


def test_member_keeps_latest_nickname(union):
    assert union.names["b"] == "BRAVO"


def test_live_season_from_raid_list(union_store):
    u = build_union(union_store, me=None, now=350)
    assert u.live == 46


def test_unknown_difficulty_ignored(union_store):
    path = union_store.raw_dir / "union" / "1000046.json"
    raw = json.loads(path.read_text(encoding="utf-8"))
    raw["raid"]["participate_data"].append(
        {**raw["raid"]["participate_data"][0], "difficulty": 3}
    )
    path.write_text(json.dumps(raw), encoding="utf-8")
    u = build_union(union_store, me="a", now=1000)
    assert len([h for h in u.hits if h["season"] == 46]) == 11


def test_write_union_parsed(union_store, union):
    write_union_parsed(union_store, union)
    text = (union_store.parsed_dir / "union_hits.csv").read_text(encoding="utf-8-sig")
    assert text.splitlines()[0].startswith(
        "season,day,mode,level,step,code,boss,member,damage,final,slot1"
    )
    assert text.count("\n") == 21


import asyncio

import httpx
import pytest

from shiniri_cli.blablalink.fetch import AuthError
from shiniri_cli.union.data import SIZE_TRUST, UnionError, fetch_union, is_final

GUILD_OK = {
    "code": 0,
    "data": {"card": {"guild_id": "1", "guild_name": "TEST", "guild_member_cnt": 4}},
}


def _stored_hits(
    body,
):  # the server answering with what's already stored, so the hit count never drops
    return {
        "code": 0,
        "data": {
            "participate_data": UNION_FIXTURE.get(f"union/{body['season_id']}", {})
            .get("raid", {})
            .get("participate_data", [])
        },
    }


MEMBERS_OK = {
    "code": 0,
    "data": {
        "items": [
            {"member_id": "a", "nickname": "ALPHA", "level": 900, "synchro_level": 800}
        ]
    },
}


def _client(
    seen, raid=_stored_hits, guild=GUILD_OK, members=MEMBERS_OK, live_id="1000046"
):
    def handler(req):
        name = req.url.path.rsplit("/", 1)[-1]
        body = json.loads(req.content)
        seen.append((name, body.get("season_id")))
        if name == "GetUnionRaidLevelInfo":
            seen.append(body)
            data = {"level_info": [], "manager_info": {"id": live_id}}
            return httpx.Response(200, json={"code": 0, "data": data})
        if (
            name == "GetUnionRaidData"
        ):  # no manager_info here, only the level answer carries it
            return httpx.Response(200, json=raid({**body, "season_id": live_id}))
        if name == "GetMyGuildInfo":
            return httpx.Response(200, json=guild)
        if name == "GetGuildMembers":
            return httpx.Response(200, json=members)
        if name == "GetUnionRaidLevelDataOfGuildSeason":
            return httpx.Response(200, json={"code": 0, "data": {"level_info": []}})
        return httpx.Response(200, json=raid(body))

    return httpx.AsyncClient(
        transport=httpx.MockTransport(handler), cookies={"game_openid": "oid"}
    )


def _run(store, client, now, **kw):
    return asyncio.run(fetch_union(store, client, now, delay=(0, 0), **kw))


def _add_season(store, sid, start, end):
    seasons = store.load_raw("raid_list")
    store.save_raw(
        "raid_list", seasons + [{"id": sid, "start_ts": start, "end_ts": end}]
    )


def test_fetch_saves_missing_and_keeps_final(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    seen = []
    assert _run(union_store, _client(seen), 1200) == {
        45: "kept",
        46: "kept (+roster)",
        47: "saved",
    }
    assert {s for _, s in seen if s} == {"1000047"}
    saved = union_store.load_raw("union/1000047")
    assert saved["fetched_ts"] == 1200 and saved["guild"]["guild_member_cnt"] == 4


def test_fetch_body(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    bodies = []

    def handler(req):
        bodies.append(json.loads(req.content))
        return httpx.Response(
            200,
            json=GUILD_OK if "GetMyGuild" in req.url.path else {"code": 0, "data": {}},
        )

    # past SIZE_TRUST, so the locked seasons ask for no roster and the level call comes second
    _run(
        union_store,
        httpx.AsyncClient(transport=httpx.MockTransport(handler)),
        400 + SIZE_TRUST + 1,
    )
    assert bodies[0] == {"ignore_toast": True}
    assert bodies[1] == {"area_id": 85, "guild_id": "1", "season_id": "1000047"}


def test_fetch_refreshes_unfinal_then_locks(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw("union/1000046", {**raw, "fetched_ts": 350})
    assert (
        _run(union_store, _client([]), 1000)[46] == "saved"
    )  # ended, but inside the grace hour
    assert _run(union_store, _client([]), 5000)[46] == "saved"
    seen = []
    assert _run(union_store, _client(seen), 6000)[46] == "kept"
    assert [s for _, s in seen if s] == []


def test_failed_call_never_replaces(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw("union/1000046", {**raw, "fetched_ts": 350})
    before = (union_store.raw_dir / "union" / "1000046.json").read_bytes()
    res = _run(
        union_store,
        _client([], raid=lambda b: {"code": 1, "msg": "boom", "data": None}),
        1000,
    )
    assert res[46] == "failed: boom"
    assert (union_store.raw_dir / "union" / "1000046.json").read_bytes() == before


def test_guild_error_touches_nothing(union_store):
    seen = []
    with pytest.raises(UnionError, match="user not in guild"):
        _run(
            union_store,
            _client(
                seen, guild={"code": 1303028, "msg": "user not in guild", "data": None}
            ),
            1000,
        )
    assert len(seen) == 1
    with pytest.raises(AuthError):
        _run(
            union_store,
            _client([], guild={"code": 300001, "msg": "game not login"}),
            1000,
        )


def test_live_only(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw(
        "union/1000046", {**raw, "fetched_ts": 320}
    )  # stored earlier in the live week
    seen = []
    assert _run(union_store, _client(seen), 350, live_only=True) == {46: "saved"}
    assert [s[0] for s in seen if isinstance(s, tuple)][1:] == [
        "GetUnionRaidLevelInfo",
        "GetUnionRaidData",
        "GetGuildMembers",
    ]
    assert {"guild_id": "1", "nikke_area_id": 85, "intl_open_id": "oid"} in seen
    assert len(union_store.load_raw("union/1000046")["raid"]["participate_data"]) == 11
    assert _run(union_store, _client([]), 1000, live_only=True) == {}


def test_other_union_never_overwrites(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw("union/1000046", {**raw, "fetched_ts": 350})
    other = {
        "code": 0,
        "data": {
            "card": {"guild_id": "999", "guild_name": "NEW", "guild_member_cnt": 30}
        },
    }
    assert _run(union_store, _client([], guild=other), 1000)[46] == "kept (other union)"
    assert union_store.load_raw("union/1000046")["guild"]["guild_id"] == "1"


def test_fewer_hits_never_replace(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw("union/1000046", {**raw, "fetched_ts": 350})
    empty = _client([], raid=lambda b: {"code": 0, "data": {"participate_data": []}})
    assert (
        _run(union_store, empty, 1000)[46] == "failed: fewer hits than stored (11 → 0)"
    )
    assert len(union_store.load_raw("union/1000046")["raid"]["participate_data"]) == 11


def test_live_fewer_hits_never_replace(union_store):
    empty = _client([], raid=lambda b: {"code": 0, "data": {"participate_data": []}})
    out = _run(union_store, empty, 350, live_only=True)
    assert out == {46: "failed: fewer hits than stored (11 → 0)"}
    assert len(union_store.load_raw("union/1000046")["raid"]["participate_data"]) == 11


def test_not_final_right_after_end(union_store):
    season = {"end_ts": 400}
    assert not is_final({"fetched_ts": 401}, season) and is_final(
        {"fetched_ts": 400 + 3601}, season
    )


def test_partial_results_survive_auth_error(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    _add_season(union_store, 1000048, 900, 1100)
    calls = []

    def handler(req):
        name = req.url.path.rsplit("/", 1)[-1]
        if name == "GetMyGuildInfo":
            return httpx.Response(200, json=GUILD_OK)
        sid = json.loads(req.content).get("season_id")
        calls.append(sid)
        if sid == "1000048":
            return httpx.Response(200, json={"code": 300001, "msg": "game not login"})
        return httpx.Response(200, json={"code": 0, "data": {"participate_data": []}})

    results = {}
    with pytest.raises(AuthError):
        asyncio.run(
            fetch_union(
                union_store,
                httpx.AsyncClient(transport=httpx.MockTransport(handler)),
                99999,
                delay=(0, 0),
                results=results,
            )
        )
    assert results[47] == "saved"


def test_network_error_is_not_a_refusal(union_store):
    def handler(req):
        raise httpx.ConnectTimeout("x")

    with pytest.raises(UnionError, match="can't reach blablalink"):
        _run(
            union_store, httpx.AsyncClient(transport=httpx.MockTransport(handler)), 1000
        )
    with pytest.raises(UnionError, match="union info refused: user not in guild"):
        _run(
            union_store,
            _client([], guild={"code": 1303028, "msg": "user not in guild"}),
            1000,
        )


def test_saved_season_stores_members(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    seen = []
    _run(union_store, _client(seen), 1200)
    assert (
        union_store.load_raw("union/1000047")["members"] == MEMBERS_OK["data"]["items"]
    )
    assert ("GetGuildMembers", None) in seen


def test_members_body(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    bodies = []

    def handler(req):
        name = req.url.path.rsplit("/", 1)[-1]
        bodies.append((name, json.loads(req.content)))
        if name == "GetMyGuildInfo":
            return httpx.Response(200, json=GUILD_OK)
        if name == "GetGuildMembers":
            return httpx.Response(200, json=MEMBERS_OK)
        return httpx.Response(200, json={"code": 0, "data": {}})

    _run(union_store, httpx.AsyncClient(transport=httpx.MockTransport(handler)), 1200)
    assert ("GetGuildMembers", {"guild_id": "1", "nikke_area_id": "85"}) in bodies


def test_members_failure_keeps_old_roster(union_store):
    raw = union_store.load_raw("union/1000046")
    union_store.save_raw(
        "union/1000046", {**raw, "fetched_ts": 350, "members": [{"member_id": "old"}]}
    )
    _run(
        union_store, _client([], members={"code": 1, "msg": "boom", "data": None}), 1000
    )
    saved = union_store.load_raw("union/1000046")
    assert saved["members"] == [{"member_id": "old"}] and saved["fetched_ts"] == 1000


def test_recent_locked_season_gets_current_roster(union_store):
    # s46 ended at 400 and is locked (fetched 10000); 400 + SIZE_TRUST is still ahead
    assert _run(union_store, _client([]), 5000)[46] == "kept (+roster)"
    saved = union_store.load_raw("union/1000046")
    assert (
        saved["members"] == MEMBERS_OK["data"]["items"] and saved["fetched_ts"] == 10000
    )


def test_old_locked_season_gets_no_roster(union_store):
    assert _run(union_store, _client([]), 400 + SIZE_TRUST + 1)[46] == "kept"
    assert "members" not in union_store.load_raw("union/1000046")


def test_build_union_carries_members_and_hit_nickname(union_store):
    u = build_union(union_store, None, 0)
    assert u.seasons[46]["members"] is None
    assert {
        h["nickname"] for h in u.hits if h["season"] == 45 and h["openid"] == "b"
    } == {"BRAVO_OLD"}


def test_only_newest_locked_season_gets_current_roster(union_store):
    seen = []
    res = _run(
        union_store, _client(seen), 5000
    )  # s45 and s46 both locked and inside SIZE_TRUST
    assert res[45] == "kept" and res[46] == "kept (+roster)"
    assert "members" not in union_store.load_raw("union/1000045")
    assert [n for n, _ in seen].count("GetGuildMembers") == 1


def test_members_without_id_are_dropped(union_store):
    _add_season(union_store, 1000047, 900, 1100)
    bad = {
        "code": 0,
        "data": {
            "items": [{"nickname": "NOID"}, "junk", MEMBERS_OK["data"]["items"][0]]
        },
    }
    _run(union_store, _client([], members=bad), 1200)
    assert (
        union_store.load_raw("union/1000047")["members"] == MEMBERS_OK["data"]["items"]
    )


def test_live_season_mismatch_stores_nothing(union_store):
    before = union_store.load_raw("union/1000046")
    out = _run(union_store, _client([], live_id="1000099"), 350, live_only=True)
    assert out[46].startswith("failed: live season mismatch")
    assert union_store.load_raw("union/1000046") == before


def test_live_needs_openid(union_store):
    client = _client([])
    client.cookies.clear()
    with pytest.raises(UnionError, match="game_openid"):
        _run(union_store, client, 350, live_only=True)


# The spec's appendix sample (ids and names faked).
GUILD_MEMBERS = {
    "code": 0,
    "code_type": 0,
    "msg": "ok",
    "seq": "x",
    "data": {
        "guild_id": "1",
        "nikke_area_id": 85,
        "items": [
            {
                "bind_area_id": 85,
                "icon_id": "509902",
                "level": 948,
                "member_id": "9000000000000000001",
                "nickname": "MEMBERA",
                "synchro_level": 821,
            },
            {
                "bind_area_id": 85,
                "icon_id": "518500",
                "level": 935,
                "member_id": "9000000000000000002",
                "nickname": "MEMBERB",
                "synchro_level": 776,
            },
        ],
    },
}


def _roster(store, members, now, seen=None):
    from shiniri_cli.union.data import fetch_guild_members

    return asyncio.run(
        fetch_guild_members(
            store, _client([] if seen is None else seen, members=members), now
        )
    )


def test_guild_members_saved_with_fetched_ts(union_store):
    seen = []
    assert _roster(union_store, GUILD_MEMBERS, 5000, seen) == "roster: 2 members, saved"
    assert ("GetGuildMembers", None) in seen and ("GetMyGuildInfo", None) not in seen
    assert union_store.load_raw("guild_members") == {
        **GUILD_MEMBERS["data"],
        "fetched_ts": 5000,
    }


def test_unchanged_guild_members_leave_the_file(union_store):
    _roster(union_store, GUILD_MEMBERS, 5000)
    before = (union_store.raw_dir / "guild_members.json").read_bytes()
    reordered = copy.deepcopy(GUILD_MEMBERS)
    reordered["data"]["items"].reverse()
    assert _roster(union_store, reordered, 6000) == "roster: 2 members, unchanged"
    assert (union_store.raw_dir / "guild_members.json").read_bytes() == before


def test_nickname_change_rewrites_guild_members(union_store):
    _roster(union_store, GUILD_MEMBERS, 5000)
    renamed = copy.deepcopy(GUILD_MEMBERS)
    renamed["data"]["items"][1]["nickname"] = "MEMBERC"
    assert _roster(union_store, renamed, 6000) == "roster: 2 members, saved"
    stored = union_store.load_raw("guild_members")
    assert stored["fetched_ts"] == 6000 and stored["items"][1]["nickname"] == "MEMBERC"


@pytest.mark.parametrize(
    "answer, line",
    [
        ({"code": 0, "data": {"items": []}}, "roster: no members"),
        (
            {"code": 1303028, "msg": "user not in guild", "data": None},
            "roster: user not in guild",
        ),
        ({"code": 300001, "msg": "game not login"}, "roster: cookie rejected"),
    ],
)
def test_empty_or_failed_answer_keeps_the_file(union_store, answer, line):
    _roster(union_store, GUILD_MEMBERS, 5000)
    assert _roster(union_store, answer, 6000) == line
    assert union_store.load_raw("guild_members")["fetched_ts"] == 5000


def test_guild_members_needs_a_stored_season(store):
    assert _roster(store, GUILD_MEMBERS, 5000) == "roster: no union season stored"


def test_transport_error_keeps_the_file(union_store, monkeypatch):
    from shiniri_cli.blablalink import fetch
    from shiniri_cli.union.data import fetch_guild_members

    _roster(union_store, GUILD_MEMBERS, 5000)

    async def no_wait(s):
        return None

    monkeypatch.setattr(fetch.asyncio, "sleep", no_wait)  # api_call's retry pause

    def down(req):
        raise httpx.ConnectError("refused")

    client = httpx.AsyncClient(transport=httpx.MockTransport(down))
    line = asyncio.run(fetch_guild_members(union_store, client, 6000))
    assert line == "roster: ConnectError"
    assert union_store.load_raw("guild_members")["fetched_ts"] == 5000


def test_level_up_alone_leaves_guild_members(union_store):
    _roster(union_store, GUILD_MEMBERS, 5000)
    levelled = copy.deepcopy(GUILD_MEMBERS)
    levelled["data"]["items"][0].update(level=949, synchro_level=822)
    assert _roster(union_store, levelled, 6000) == "roster: 2 members, unchanged"
    assert union_store.load_raw("guild_members")["fetched_ts"] == 5000
