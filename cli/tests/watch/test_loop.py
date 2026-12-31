import asyncio
import json
from datetime import UTC, datetime, timedelta

import httpx
import pytest

from shiniri_cli.blablalink.fetch import AuthError
from shiniri_cli.gametime import WIB
from shiniri_cli.watch import loop
from shiniri_cli.watch.loop import next_tick, raid_sync_due


@pytest.mark.parametrize(
    ("now", "want"),
    [
        # 19:59 UTC on the 20th is 02:59 WIB on the 21st
        (datetime(2026, 11, 20, 19, 59, 40, tzinfo=UTC), (21, 3, 9)),
        (datetime(2026, 11, 20, 19, 59, tzinfo=UTC), (21, 3, 9)),  # strictly after
        (datetime(2026, 11, 20, 12, 49, 5, tzinfo=WIB), (20, 12, 59)),
        (datetime(2026, 11, 20, 12, 10, tzinfo=WIB), (20, 12, 19)),
        (datetime(2026, 11, 20, 12, 59, 30, tzinfo=WIB), (20, 13, 9)),
        (datetime(2026, 11, 20, 23, 59, 30, tzinfo=WIB), (21, 0, 9)),
        # a check that ran past :09 skips it
        (datetime(2026, 11, 20, 13, 11, tzinfo=WIB), (20, 13, 19)),
    ],
)
def test_next_tick(now, want):
    day, hour, minute = want
    assert next_tick(now) == datetime(2026, 11, day, hour, minute, tzinfo=WIB)


START = datetime(2026, 12, 4, 3, tzinfo=WIB)  # season 47


def _season(store, difficulty=None, hits=(), fetched=START + timedelta(days=9)):
    """Season 47 running from START for 6 days; `hits` are (difficulty, 0-based day).
    `fetched` defaults to late enough to count as fetched since any reset."""
    start = int(START.timestamp())
    season = {"id": 1000047, "start_ts": start, "end_ts": start + 6 * 86400 - 1}
    store.save_raw("raid_list", [season])
    if difficulty:
        store.save_raw(
            "union/1000047",
            {
                "fetched_ts": int(fetched.timestamp()),
                "level": {"level_info": [{"difficulty": difficulty, "level": 1}]},
                "raid": {
                    "participate_data": [{"difficulty": d, "day": n} for d, n in hits]
                },
            },
        )


def _at(day, hour, minute):
    return datetime(2026, 12, day, hour, minute, tzinfo=WIB)


NORMAL, HARD = (1, 0), (2, 1)


@pytest.mark.parametrize(
    ("difficulty", "hits", "at", "want"),
    [
        (2, [HARD], _at(3, 3, 9), False),  # not started
        (2, [HARD], _at(10, 3, 9), False),  # ended
        (None, [], _at(4, 3, 9), True),  # started, nothing stored yet
        (None, [], _at(4, 3, 19), True),  # the 03:09 sync failed
        (1, [NORMAL], _at(5, 3, 9), True),
        (1, [NORMAL], _at(5, 3, 19), False),
        (2, [NORMAL], _at(5, 3, 19), True),  # hard mode day, no hard hits yet
        (2, [NORMAL, HARD], _at(5, 21, 49), True),
        (2, [NORMAL, HARD], _at(6, 2, 49), True),  # still the same game day
        (2, [NORMAL, HARD], _at(6, 3, 9), True),  # the day after
        (2, [NORMAL, HARD], _at(6, 3, 19), False),
    ],
)
def test_raid_sync_due(store, difficulty, hits, at, want):
    _season(store, difficulty, hits)
    assert raid_sync_due(store, at) is want


def test_raid_sync_not_due_without_a_raid_list(store):
    assert raid_sync_due(store, _at(5, 3, 9)) is False


@pytest.fixture(autouse=True)
def no_roledata_network(monkeypatch):
    from shiniri_cli.watch import loop

    async def fetch(store_, client, *, force):
        return "roledata new 0"

    monkeypatch.setattr(loop, "fetch_roledata", fetch)


def test_check_runs_outpost_first_and_survives_its_failure(store, monkeypatch):
    async def ok(store_, now, client, openid):
        return f"outpost: {openid}"

    async def boom(*a):
        raise KeyError("outpost_battle_storage_fullness")

    monkeypatch.setattr(loop.telegram, "remind", lambda *a: "")
    run = lambda: _check_with_gacha(
        store, monkeypatch, lambda api: "n", lambda *a: "r"
    )[1]
    monkeypatch.setattr(loop, "check_outpost", ok)
    monkeypatch.setattr(loop.telegram, "load_config", lambda st: None)
    assert not any(line.startswith("outpost") for line in run())
    monkeypatch.setattr(loop.telegram, "load_config", lambda st: ("t", 1))
    assert run()[0] == "outpost: me"
    monkeypatch.setattr(loop, "check_outpost", boom)
    lines = run()
    assert lines[0].startswith("outpost: KeyError") and len(lines) > 1


def test_check_joins_clears_and_union(store, monkeypatch):
    from shiniri_cli.sheets import clear as clear_sheet
    from shiniri_cli.sheets import union as union_sheet
    from shiniri_cli.watch import loop

    store.config_dir.mkdir(parents=True, exist_ok=True)
    (store.config_dir / "sheets.json").write_text(
        json.dumps({"spreadsheet_id": "x"}), encoding="utf-8"
    )
    monkeypatch.setattr(loop, "load_cookie", lambda s: {"game_openid": "me"})
    monkeypatch.setattr(loop, "service_account_token", lambda p: "token")
    monkeypatch.setattr(loop, "HttpSheets", lambda *a: "sheets")
    seen = {}

    async def fake_check_once(store_, now, client, openid, write, clears=None):
        return await clears()

    async def fake_clears(store_, client, api, *, timestamp, log):
        log("Campaign: wrote")
        return "Campaign +0 · Tower +0"

    async def fake_union(store_, client, api, *, timestamp, now, log):
        seen.update(api=api, now=now)
        return "Union +1 · Roster +1"

    monkeypatch.setattr(loop, "check_once", fake_check_once)
    monkeypatch.setattr(clear_sheet, "sync_clears", fake_clears)
    monkeypatch.setattr(union_sheet, "sync_union", fake_union)

    async def fake_sync(store_, client):
        return {"raid_list": "changed"}

    monkeypatch.setattr(loop, "sync_reference", fake_sync)
    now = datetime(2026, 11, 20, 12, 59, tzinfo=WIB)
    lines = []
    assert (
        loop._check(store, now, lines.append)
        == "Campaign +0 · Tower +0 · Union +1 · Roster +1"
    )
    assert lines == [
        "sync: raid_list changed · roledata new 0",
        "Campaign: wrote",
        "NikkeDatabase: no gacha_spreadsheet_id",
        "RosterLog: no gacha_spreadsheet_id",
        "EquipLog: no gacha_spreadsheet_id",
        "CostumeDatabase: no gacha_spreadsheet_id",
    ]
    assert seen == {"api": "sheets", "now": now.timestamp()}


def _check_with_gacha(
    store,
    monkeypatch,
    fake_nikke,
    fake_roster,
    fake_costume=lambda api: "CostumeDatabase +0",
    fake_equip=lambda api, database, day: "EquipLog +0",
    now=datetime(2026, 11, 20, 12, 59, tzinfo=WIB),
    check_once=None,
):
    from shiniri_cli.sheets import clear as clear_sheet
    from shiniri_cli.sheets import costume as costume_sheet
    from shiniri_cli.sheets import equip as equip_sheet
    from shiniri_cli.sheets import nikke as nikke_sheet
    from shiniri_cli.sheets import roster as roster_sheet
    from shiniri_cli.sheets import union as union_sheet
    from shiniri_cli.watch import loop

    store.config_dir.mkdir(parents=True, exist_ok=True)
    (store.config_dir / "sheets.json").write_text(
        json.dumps({"spreadsheet_id": "x", "gacha_spreadsheet_id": "g"}),
        encoding="utf-8",
    )
    monkeypatch.setattr(loop, "load_cookie", lambda s: {"game_openid": "me"})
    monkeypatch.setattr(loop, "service_account_token", lambda p: "token")
    monkeypatch.setattr(loop, "HttpSheets", lambda sid, *a: f"sheets:{sid}")
    apis = {}

    async def fake_check_once(store_, now, client, openid, write, clears=None):
        return await clears()

    async def fake_clears(store_, client, api, *, timestamp, log):
        apis["clears"] = api
        return "Campaign +0"

    async def fake_union(store_, client, api, *, timestamp, now, log):
        apis["union"] = api
        return "Union +1"

    async def fake_sync(store_, client):
        return {"raid_list": "changed"}

    monkeypatch.setattr(loop, "check_once", check_once or fake_check_once)
    monkeypatch.setattr(clear_sheet, "sync_clears", fake_clears)
    monkeypatch.setattr(union_sheet, "sync_union", fake_union)
    monkeypatch.setattr(loop, "sync_reference", fake_sync)
    monkeypatch.setattr(
        nikke_sheet,
        "sync_nikke_database",
        lambda store_, api, *, timestamp: fake_nikke(api),
    )

    async def roster(client, openid, api, *, day, timestamp):
        return fake_roster(openid, api, day, timestamp)

    monkeypatch.setattr(roster_sheet, "sync_roster_log", roster)

    async def equip(client, openid, api, database, *, day, timestamp):
        return fake_equip(api, database, day)

    monkeypatch.setattr(equip_sheet, "sync_equip_log", equip)

    async def costumes(store_, client, openid, api, *, timestamp):
        return fake_costume(api)

    monkeypatch.setattr(costume_sheet, "sync_costume_database", costumes)
    lines = []
    text = loop._check(store, now, lines.append)
    return text, lines, apis


def test_check_syncs_costume_database(store, monkeypatch):
    seen = []

    def fake_costume(api):
        seen.append(api)
        return "CostumeDatabase +3"

    _, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "n", lambda *a: "r", fake_costume
    )
    assert seen == ["sheets:g"] and lines[-1] == "CostumeDatabase +3"


def test_content_pr_is_checked_only_from_20_wib(store, monkeypatch):
    from shiniri_cli.watch import content_pr

    ran = []
    monkeypatch.setattr(
        content_pr, "run_once", lambda *a, **k: ran.append(a[1]) or "content: ran"
    )
    for hour in (12, 19, 20):
        _, lines, _ = _check_with_gacha(
            store,
            monkeypatch,
            lambda api: "n",
            lambda *a: "r",
            now=datetime(2026, 11, 20, hour, 59, tzinfo=WIB),
        )
        assert (lines[-1] == "content: ran") == (hour == 20)
    assert ran == ["2026-11-20"]


def test_costume_exception_is_a_line_not_a_crash(store, monkeypatch):
    def boom(api):
        raise RuntimeError("client died")

    _, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "n", lambda *a: "r", boom
    )
    assert lines[-1] == "CostumeDatabase: RuntimeError: client died"


def test_check_syncs_nikke_database(store, monkeypatch):
    seen = []

    def fake_nikke(api):
        seen.append(api)
        return "NikkeDatabase +2"

    text, lines, apis = _check_with_gacha(
        store, monkeypatch, fake_nikke, lambda *a: "RosterLog +0"
    )
    assert seen == ["sheets:g"] and lines[-4] == "NikkeDatabase +2"
    assert (
        apis == {"clears": "sheets:x", "union": "sheets:x"}
        and text == "Campaign +0 · Union +1"
    )


def test_check_logs_roster_after_nikke_database(store, monkeypatch):
    seen = []

    def fake_roster(*args):
        seen.append(args)
        return "RosterLog +2"

    text, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "NikkeDatabase +2", fake_roster
    )
    assert lines[-4:-2] == ["NikkeDatabase +2", "RosterLog +2"]
    assert seen == [("me", "sheets:g", "2026-11-20", "2026-11-20 12:59:00")]
    assert text == "Campaign +0 · Union +1"


def test_roster_failure_leaves_the_rest(store, monkeypatch):
    text, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "NikkeDatabase +2", lambda *a: "RosterLog: boom"
    )
    assert (
        lines[-4:-2] == ["NikkeDatabase +2", "RosterLog: boom"]
        and text == "Campaign +0 · Union +1"
    )


def test_refresh_reference_line(store, monkeypatch):
    from shiniri_cli.watch import loop

    async def fake(store_, client):
        return {"nikke_list_en": "changed", "stage_list": "unchanged"}

    monkeypatch.setattr(loop, "sync_reference", fake)
    assert (
        asyncio.run(loop.refresh_reference(store))
        == "sync: nikke_list_en changed · stage_list unchanged · roledata new 0"
    )
    assert "sync" in store.state()  # the shell's "synced …" status moves too


def _patch_reference(monkeypatch, fetch):
    from shiniri_cli.watch import loop

    async def fake(store_, client):
        return {"nikke_list_en": "unchanged"}

    monkeypatch.setattr(loop, "sync_reference", fake)
    monkeypatch.setattr(loop, "fetch_roledata", fetch)


def test_refresh_reference_includes_roledata_line(store, monkeypatch):
    from shiniri_cli.watch import loop

    async def fetch(store_, client, *, force):
        return "roledata new 2"

    _patch_reference(monkeypatch, fetch)
    assert asyncio.run(loop.refresh_reference(store)).endswith("· roledata new 2")


def test_refresh_reference_skips_full_refresh_same_day(store, monkeypatch):
    from shiniri_cli.watch import loop

    forces = []

    async def fetch(store_, client, *, force):
        forces.append(force)
        return "roledata new 0"

    _patch_reference(monkeypatch, fetch)
    now = datetime(2026, 11, 20, 12, 0, tzinfo=WIB)
    asyncio.run(loop.refresh_reference(store, now))  # no state: full refresh
    (store.root / "data" / "state.json").write_text(
        json.dumps({"roledata": "2026-11-20 11:00"}), encoding="utf-8"
    )
    asyncio.run(loop.refresh_reference(store, now))  # stamped that game day
    assert forces == [True, False]


def test_refresh_reference_roledata_error_is_a_line(store, monkeypatch):
    from shiniri_cli.watch import loop

    async def fetch(store_, client, *, force):
        raise RuntimeError("cdn died")

    _patch_reference(monkeypatch, fetch)
    line = asyncio.run(loop.refresh_reference(store))
    assert line.startswith("sync:") and "roledata: RuntimeError: cdn died" in line


def test_refresh_reference_never_raises(store):  # tmp store has no config/sources.json
    from shiniri_cli.watch import loop

    assert asyncio.run(loop.refresh_reference(store)).startswith(
        "sync: FileNotFoundError: "
    )
    assert "sync" not in store.state()


def test_roster_exception_is_a_line_not_a_crash(store, monkeypatch):
    def boom(*a):
        raise RuntimeError("client died")

    text, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "NikkeDatabase +2", boom
    )
    assert (
        lines[-3] == "RosterLog: RuntimeError: client died"
        and text == "Campaign +0 · Union +1"
    )


def test_check_logs_equip_after_roster_and_before_costumes(store, monkeypatch):
    seen = []

    def fake_equip(api, database, day):
        seen.append((api, database, day))
        return "EquipLog +3"

    _, lines, _ = _check_with_gacha(
        store,
        monkeypatch,
        lambda api: "n",
        lambda *a: "RosterLog +2",
        fake_equip=fake_equip,
    )
    assert seen == [
        ("sheets:x", "sheets:g", "2026-11-20")
    ]  # writes journal, names from gacha
    assert lines[-3:] == ["RosterLog +2", "EquipLog +3", "CostumeDatabase +0"]


def test_equip_failure_leaves_the_rest(store, monkeypatch):
    def boom(api, database, day):
        raise RuntimeError("client died")

    _, lines, _ = _check_with_gacha(
        store, monkeypatch, lambda api: "n", lambda *a: "r", fake_equip=boom
    )
    assert lines[-2:] == ["EquipLog: RuntimeError: client died", "CostumeDatabase +0"]


def test_edelweiss_push_runs_after_gacha_steps_when_configured(store, monkeypatch):
    from shiniri_cli.union import data as union
    from shiniri_cli.watch import edelweiss

    async def fake_roster(store_, client, now):
        calls.append("roster")
        return "roster: 1 members, saved"

    async def fake_live(store_, client, now, live_only=False):
        calls.append(("live", live_only))
        return {47: "saved"}

    monkeypatch.setattr(union, "fetch_guild_members", fake_roster)
    monkeypatch.setattr(union, "fetch_union", fake_live)
    calls = []
    monkeypatch.setattr(
        edelweiss,
        "push",
        lambda st, http, url, token: (
            calls.append((url, token)) or "edelweiss: up to date"
        ),
    )
    _, lines, _ = _check_with_gacha(store, monkeypatch, lambda api: "n", lambda *a: "r")
    assert calls == [] and not any(l.startswith("edelweiss") for l in lines)

    monkeypatch.setattr(edelweiss, "load_config", lambda st: ("https://e", "t"))
    _, lines, _ = _check_with_gacha(store, monkeypatch, lambda api: "n", lambda *a: "r")
    assert calls == [("live", True), "roster", ("https://e", "t")]
    assert lines[-4:] == [
        "CostumeDatabase +0",
        "union: 47 saved",
        "roster: 1 members, saved",
        "edelweiss: up to date",
    ]


def _edelweiss_on(monkeypatch, fake_live):
    from shiniri_cli.union import data as union
    from shiniri_cli.watch import edelweiss

    async def fake_roster(store_, client, now):
        return "roster: 1 members, unchanged"

    monkeypatch.setattr(union, "fetch_guild_members", fake_roster)
    monkeypatch.setattr(union, "fetch_union", fake_live)
    monkeypatch.setattr(edelweiss, "load_config", lambda st: ("https://e", "t"))
    monkeypatch.setattr(edelweiss, "push", lambda *a: "edelweiss: up to date")


def test_live_season_fetched_even_when_profile_row_already_written(store, monkeypatch):
    async def written(store_, now, client, openid, write, clears=None):
        return (
            "game day 2026-11-20: already written"  # clears (and sync_union) never run
        )

    async def no_live(store_, client, now, live_only=False):
        assert live_only
        return {}

    _edelweiss_on(monkeypatch, no_live)
    text, lines, apis = _check_with_gacha(
        store, monkeypatch, lambda api: "n", lambda *a: "r", check_once=written
    )
    assert text.endswith("already written") and "union" not in apis
    assert lines[-3:] == [
        "union: no live season",
        "roster: 1 members, unchanged",
        "edelweiss: up to date",
    ]


def test_live_season_failure_is_a_line_and_push_still_runs(store, monkeypatch):
    from shiniri_cli.blablalink.fetch import AuthError

    async def rejected(store_, client, now, live_only=False):
        raise AuthError("cookie expired")

    _edelweiss_on(monkeypatch, rejected)
    _, lines, _ = _check_with_gacha(store, monkeypatch, lambda api: "n", lambda *a: "r")
    assert lines[-3:] == [
        "union: AuthError: cookie expired",
        "roster: 1 members, unchanged",
        "edelweiss: up to date",
    ]


def _watch(store, monkeypatch, start, stop, check=None):
    """Run `watch` on a fake clock from `start` until it would sleep past `stop`; the times _check ran."""
    from shiniri_cli.watch import telegram

    now, checks = [start], []

    def sleep(seconds):
        now[0] += timedelta(seconds=seconds)
        if now[0] > stop:
            raise KeyboardInterrupt

    def fake_check(store_, at, log):
        checks.append(at.strftime("%H:%M"))
        if check:
            now[0] += check
        return "checked"

    monkeypatch.setattr(telegram, "load_config", lambda st: None)
    monkeypatch.setattr(loop, "_check", fake_check)
    loop.watch(store, sleep=sleep, clock=lambda: now[0])
    return checks


def _raid_on(store, monkeypatch, fetch):
    """Edelweiss configured, `fetch_union` faked, the ingest answering 204; the requests it got."""
    from shiniri_cli.union import data as union

    for var in ("EDELWEISS_URL", "EDELWEISS_INGEST_TOKEN"):
        monkeypatch.delenv(var, raising=False)
    store.config_dir.mkdir(exist_ok=True)
    (store.config_dir / "cookie.txt").write_text(
        "game_openid=me; game_token=x", encoding="utf-8"
    )
    (store.config_dir / "edelweiss.json").write_text(
        json.dumps({"url": "https://e", "token": "s3cret"}), encoding="utf-8"
    )
    monkeypatch.setattr(union, "fetch_union", fetch)
    puts = []

    def answer(request):
        puts.append(request)
        return httpx.Response(204)

    real = httpx.Client
    monkeypatch.setattr(
        httpx, "Client", lambda: real(transport=httpx.MockTransport(answer))
    )
    return puts


def test_watch_syncs_the_raid_between_hourly_checks(store, monkeypatch, capsys):
    _season(store, 2, [NORMAL])
    fetched = []

    async def fetch(store_, client, now, live_only=False):
        assert live_only
        fetched.append(datetime.fromtimestamp(now, WIB).strftime("%H:%M"))
        _season(store, 2, [NORMAL] + [HARD] * len(fetched))
        return {47: "saved"}

    async def no_reference(*a, **k):
        raise AssertionError("a raid sync refreshes no reference file")

    def no_sheets(*a, **k):
        raise AssertionError("a raid sync touches no sheet")

    puts = _raid_on(store, monkeypatch, fetch)
    monkeypatch.setattr(loop, "sync_reference", no_reference)
    monkeypatch.setattr(loop, "service_account_token", no_sheets)
    monkeypatch.setattr(loop, "HttpSheets", no_sheets)

    checks = _watch(store, monkeypatch, _at(5, 12, 0), _at(5, 13, 9))
    assert checks == ["12:00", "12:59"]
    assert fetched == ["12:09", "12:19", "12:29", "12:39", "12:49", "13:09"]
    seasons = [r for r in puts if r.url.path == "/api/ingest/seasons/1000047"]
    assert len(seasons) == 6 and not any("cookie" in r.headers for r in puts)
    out = capsys.readouterr().out
    assert (
        "2026-12-05 12:19:00 raid sync: union: 47 saved · edelweiss: pushed 1 (1000047)"
        in out.splitlines()
    )
    assert "s3cret" not in out


def test_watch_is_silent_between_checks_off_the_hard_mode_day(
    store, monkeypatch, capsys
):
    _season(store, 1)

    async def fetch(*a, **k):
        raise AssertionError("no request on a skipped tick")

    _raid_on(store, monkeypatch, fetch)
    assert _watch(store, monkeypatch, _at(5, 12, 0), _at(5, 12, 59)) == [
        "12:00",
        "12:59",
    ]
    assert [l[20:] for l in capsys.readouterr().out.splitlines()] == [
        "checked",
        "checked",
        "stopped",
    ]


def test_raid_sync_is_off_without_edelweiss(store, monkeypatch, capsys):
    _season(store, 2, [HARD])

    async def fetch(*a, **k):
        raise AssertionError("Edelweiss is off")

    _raid_on(store, monkeypatch, fetch)
    (store.config_dir / "edelweiss.json").unlink()
    _watch(store, monkeypatch, _at(5, 12, 0), _at(5, 12, 9))
    assert "raid sync" not in capsys.readouterr().out


def test_unreadable_raid_files_are_silent_without_edelweiss(store, monkeypatch, capsys):
    (store.raw_dir / "raid_list.json").write_text("{", encoding="utf-8")
    _raid_on(store, monkeypatch, None)
    (store.config_dir / "edelweiss.json").unlink()
    _watch(store, monkeypatch, _at(5, 12, 0), _at(5, 12, 9))
    assert "raid sync" not in capsys.readouterr().out


def test_failed_raid_sync_is_one_line_and_the_loop_goes_on(store, monkeypatch, capsys):
    from shiniri_cli.union.data import UnionError

    _season(store, 2, [HARD])
    errors = [
        AuthError("cookie expired"),
        UnionError("can't reach blablalink (ConnectError)"),
    ]

    async def fetch(*a, **k):
        if errors:
            raise errors.pop(0)
        return {47: "saved"}

    _raid_on(store, monkeypatch, fetch)
    _watch(store, monkeypatch, _at(5, 12, 0), _at(5, 12, 29))
    out = capsys.readouterr().out
    lines = [l[11:] for l in out.splitlines() if "raid sync" in l]
    assert lines[:2] == [
        "12:09:00 raid sync: AuthError: cookie expired",
        "12:19:00 raid sync: UnionError: can't reach blablalink (ConnectError)",
    ]
    assert len(lines) == 3 and "47 saved" in lines[2]
    assert "s3cret" not in out


def test_failed_0309_sync_is_retried_until_one_lands(store, monkeypatch):
    _season(store, 1, [NORMAL], fetched=_at(5, 2, 59))
    fetched = []

    async def fetch(store_, client, now, live_only=False):
        at = datetime.fromtimestamp(now, WIB)
        fetched.append(at.strftime("%H:%M"))
        if len(fetched) == 1:
            raise AuthError("cookie expired")
        if len(fetched) == 2:
            return {47: "failed: no data"}  # blablalink answered, nothing stored
        _season(store, 1, [NORMAL], fetched=at)
        return {47: "saved"}

    _raid_on(store, monkeypatch, fetch)
    _watch(store, monkeypatch, _at(5, 2, 59), _at(5, 3, 49))
    assert fetched == ["03:09", "03:19", "03:29"]


def test_unreadable_season_file_does_not_stop_the_loop(store, monkeypatch, capsys):
    _season(store, 2, [HARD])
    (store.raw_dir / "union" / "1000047.json").write_text("{", encoding="utf-8")
    assert _watch(store, monkeypatch, _at(5, 12, 49), _at(5, 12, 59)) == [
        "12:49",
        "12:59",
    ]


def test_a_check_that_runs_past_a_tick_skips_it(store, monkeypatch):
    _season(store, 2, [HARD])
    fetched = []

    async def fetch(store_, client, now, live_only=False):
        fetched.append(datetime.fromtimestamp(now, WIB).strftime("%H:%M"))
        return {}

    _raid_on(store, monkeypatch, fetch)
    _watch(
        store, monkeypatch, _at(5, 11, 59), _at(5, 12, 19), check=timedelta(minutes=12)
    )
    assert fetched == ["12:19"]


def test_watch_logs_missing_config_and_keeps_going(store, capsys):
    from datetime import datetime

    from shiniri_cli.gametime import WIB
    from shiniri_cli.watch.loop import watch

    watch(store, once=True, clock=lambda: datetime(2026, 11, 20, 12, tzinfo=WIB))
    first, *rest = capsys.readouterr().out.splitlines()
    assert first.startswith(
        "2026-11-20 12:00:00 sync: FileNotFoundError"
    )  # no config/sources.json
    assert rest[-1].startswith("2026-11-20 12:00:00 ") and "cookie.txt" in rest[-1]


def test_watch_stops_cleanly_on_interrupt(store, capsys, monkeypatch):
    from datetime import datetime

    from shiniri_cli.gametime import WIB
    from shiniri_cli.watch import loop

    clock = lambda: datetime(2026, 11, 20, 12, tzinfo=WIB)

    def stop(_):
        raise KeyboardInterrupt

    loop.watch(store, sleep=stop, clock=clock)  # interrupted while sleeping
    monkeypatch.setattr(loop, "_check", lambda s, now, log: stop(0))
    loop.watch(store, clock=clock)  # interrupted mid-check
    lines = capsys.readouterr().out.splitlines()
    assert lines[-1] == "2026-11-20 12:00:00 stopped"
    assert lines.count("2026-11-20 12:00:00 stopped") == 2


def test_content_command_off_without_config(store):
    now = datetime(2026, 12, 3, 12, tzinfo=WIB)
    assert loop._content_command(store, now, print) == "content check is off"


def test_content_command_runs_a_manual_check_at_any_hour(store, monkeypatch):
    store.config_dir.mkdir(parents=True, exist_ok=True)
    (store.config_dir / "content.json").write_text("{}")
    sheets_json = store.config_dir / "sheets.json"
    sheets_json.write_text('{"spreadsheet_id": "a", "gacha_spreadsheet_id": "g"}')
    monkeypatch.setattr(loop, "service_account_token", lambda path: lambda: "tok")
    calls, lines = [], []

    def run_once(store_, day, log, *, sheets, manual):
        calls.append((day, sheets, manual))
        return "content: nothing new"

    monkeypatch.setattr(loop.content_pr, "run_once", run_once)
    now = datetime(2026, 12, 3, 12, tzinfo=WIB)
    assert loop._content_command(store, now, lines.append) == "content: nothing new"
    sheets_json.write_text('{"spreadsheet_id": "a"}')  # config is read again
    loop._content_command(store, now, lines.append)
    [(day, gacha, manual), (_, no_gacha, _)] = calls
    assert day == "2026-12-03" and manual
    assert isinstance(gacha, loop.HttpSheets) and no_gacha is None
    assert lines == ["content: nothing new"] * 2


def test_watch_hands_the_poller_the_content_command(store, monkeypatch):
    handed = []
    monkeypatch.setattr(loop.telegram, "load_config", lambda st: ("t", 1))
    monkeypatch.setattr(loop.telegram, "start_poller", lambda *a: handed.append(a[3]))
    monkeypatch.setattr(loop, "_check", lambda *a: "ok")
    loop.watch(store, once=True)
    assert handed[0]() == "content check is off"
