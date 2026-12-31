"""The `watch` loop: the hourly check and the raid syncs between."""

import asyncio
import json
import time
from collections.abc import Callable
from datetime import datetime, timedelta

import httpx

from ..blablalink.fetch import load_cookie, make_client, sync_reference
from ..blablalink.roledata import fetch_roledata, needs_full_refresh
from ..gametime import WIB, game_day, wib_timestamp
from ..sheets import clear as clear_sheet
from ..sheets import costume as costume_sheet
from ..sheets import equip as equip_sheet
from ..sheets import nikke as nikke_sheet
from ..sheets import roster as roster_sheet
from ..sheets import union as union_sheet
from ..sheets.writer import HttpSheets, service_account_token, write_row
from ..store import Store
from ..union import data as union
from . import content_pr, edelweiss, telegram
from .outpost import check_outpost
from .profile import FORM, PROFILE_HEADERS, PROFILE_TAB, check_once


def next_tick(now: datetime) -> datetime:
    """The next :09, :19, ... :59 WIB strictly after `now`. :59 is the hourly check, the rest raid syncs."""
    at = now.astimezone(WIB)
    at = at.replace(minute=at.minute // 10 * 10 + 9, second=0, microsecond=0)
    return at if at > now else at + timedelta(minutes=10)


def raid_sync_due(store: Store, tick: datetime) -> bool:
    """Whether a tick between two checks fetches the live raid. Reads stored files only."""
    now = tick.timestamp()
    season = next(
        (
            s
            for s in store.load_raw("raid_list", [])
            if s.get("start_ts", 0) <= now <= s.get("end_ts", 0)
        ),
        None,
    )
    if not season:
        return False
    # just after the reset, every day: sees hard mode start and the last hits of the day before
    if tick.astimezone(WIB).strftime("%H:%M") == "03:09":
        return True
    stored = store.load_raw(f"union/{season['id']}") or {}
    today = (
        int(now - season["start_ts"]) // 86400
    )  # 0-based; a season starts at the 03:00 reset
    # nothing stored since the reset: the 03:09 sync failed, so this tick tries again
    if stored.get("fetched_ts", 0) < season["start_ts"] + today * 86400:
        return True
    info = ((stored.get("level") or {}).get("level_info") or [{}])[0]
    if info.get("difficulty") != 2:
        return False
    # the difficulty stays 2 after the hard mode day, so the hits tell the day
    hits = (stored.get("raid") or {}).get("participate_data") or []
    return all(h.get("day") == today for h in hits if h.get("difficulty") == 2)


async def refresh_reference(store: Store, now: datetime | None = None) -> str:
    """Re-download every reference file; the `sync:` log line. Never raises: the files on disk still work."""
    now = now or datetime.now(WIB)
    try:
        async with (
            httpx.AsyncClient() as cdn
        ):  # its own client: the game cookies never go to the CDN host
            results = await sync_reference(store, cdn)
            try:
                roledata_line = await fetch_roledata(
                    store, cdn, force=needs_full_refresh(store, game_day(now))
                )
            except Exception as e:  # reference files are fine without it  # noqa: BLE001
                roledata_line = f"roledata: {type(e).__name__}: {e}"
    except Exception as e:  # a missing or bad sources.json and the like  # noqa: BLE001
        return f"sync: {type(e).__name__}: {e}"
    if any(not s.startswith("failed") for s in results.values()):
        store.mark("sync")  # same rule as the shell's sync command
    line = "sync: " + " · ".join(f"{name} {status}" for name, status in results.items())
    return f"{line} · {roledata_line}"


async def _live_season(store: Store, cookies: dict, now: datetime) -> str:
    """Fetch the running union season; the `union:` log line. Raises on a cookie, transport or disk error."""
    async with make_client(cookies) as client:
        got = await union.fetch_union(store, client, now.timestamp(), live_only=True)
    return "union: " + (
        " · ".join(f"{n} {s}" for n, s in got.items()) or "no live season"
    )


def _raid_sync(store: Store, now: datetime, log: Callable[[str], None]) -> None:
    """The light step between two checks: live season, then the Edelweiss push. One log line, or none
    when nothing is due. Never raises: the next tick tries again."""
    try:
        if not (cfg := edelweiss.load_config(store)) or not raid_sync_due(store, now):
            return
        line = asyncio.run(_live_season(store, load_cookie(store), now))
        # its own client: the token goes to Edelweiss only, no cookies ride along
        with httpx.Client() as http:
            line += f" · {edelweiss.push(store, http, *cfg)}"
    except Exception as e:  # cookie, transport, refusal, a bad file  # noqa: BLE001
        line = f"{type(e).__name__}: {e}"
    log(f"raid sync: {line}")


def _outpost_step(store: Store, now: datetime, log: Callable[[str], None]) -> None:
    try:
        if telegram.load_config(store):  # off and silent without config

            async def outpost() -> str:
                cookies = load_cookie(store)
                async with make_client(cookies) as client:
                    return await check_outpost(
                        store, now, client, cookies["game_openid"]
                    )

            log(asyncio.run(outpost()))
    except Exception as e:  # config, an unexpected answer or a disk error  # noqa: BLE001
        log(f"outpost: {type(e).__name__}: {e}")


def _daily_step(
    store: Store,
    now: datetime,
    log: Callable[[str], None],
    cookies: dict,
    sheets: HttpSheets,
) -> str:
    """The Profile row, then the clears and union tabs. Returns the check's log line."""

    def write(row: list, day: str) -> str | None:
        return write_row(
            sheets,
            PROFILE_TAB,
            PROFILE_HEADERS,
            row,
            form=FORM,
            timestamp=wib_timestamp(now),
            unless_last_a=day,
        )

    async def go() -> str:
        async with make_client(cookies) as client:

            async def sheet_sync() -> str:
                clears = await clear_sheet.sync_clears(
                    store, client, sheets, timestamp=wib_timestamp(now), log=log
                )
                raids = await union_sheet.sync_union(
                    store,
                    client,
                    sheets,
                    timestamp=wib_timestamp(now),
                    now=now.timestamp(),
                    log=log,
                )
                return f"{clears} · {raids}"

            return await check_once(
                store, now, client, cookies["game_openid"], write, clears=sheet_sync
            )

    return asyncio.run(go())


def _gacha_step(
    store: Store,
    now: datetime,
    log: Callable[[str], None],
    cookies: dict,
    sheets: HttpSheets,
    gacha: HttpSheets,
) -> None:
    """The gacha sheet's tabs. Never raises: a failure is its own line."""
    log(nikke_sheet.sync_nikke_database(store, gacha, timestamp=wib_timestamp(now)))

    async def roster() -> str:
        async with make_client(cookies) as client:
            return await roster_sheet.sync_roster_log(
                client,
                cookies["game_openid"],
                gacha,
                day=game_day(now),
                timestamp=wib_timestamp(now),
            )

    try:
        log(asyncio.run(roster()))
    # client setup or teardown; sync_roster_log itself never raises
    except Exception as e:  # noqa: BLE001
        log(f"RosterLog: {type(e).__name__}: {e}")

    async def equip() -> str:
        async with make_client(cookies) as client:
            return await equip_sheet.sync_equip_log(
                client,
                cookies["game_openid"],
                sheets,
                gacha,
                day=game_day(now),
                timestamp=wib_timestamp(now),
            )

    try:
        log(asyncio.run(equip()))
    except Exception as e:  # same as RosterLog above  # noqa: BLE001
        log(f"EquipLog: {type(e).__name__}: {e}")

    async def costumes() -> str:
        async with make_client(cookies) as client:
            return await costume_sheet.sync_costume_database(
                store,
                client,
                cookies["game_openid"],
                gacha,
                timestamp=wib_timestamp(now),
            )

    try:
        log(asyncio.run(costumes()))
    except Exception as e:  # same as RosterLog above  # noqa: BLE001
        log(f"CostumeDatabase: {type(e).__name__}: {e}")


def _edelweiss_step(
    store: Store, now: datetime, log: Callable[[str], None], cookies: dict
) -> None:
    try:
        if cfg := edelweiss.load_config(store):  # off and silent without config

            async def roster_file() -> str:
                async with make_client(cookies) as client:
                    return await union.fetch_guild_members(
                        store, client, now.timestamp()
                    )

            # every check, not only the daily sheet step: Edelweiss wants fresh bosses and hits
            try:
                log(asyncio.run(_live_season(store, cookies, now)))
            except Exception as e:  # cookie, transport, refusal or disk  # noqa: BLE001
                log(f"union: {type(e).__name__}: {e}")
            try:  # only Edelweiss reads it, so it is fetched only when the push is on
                log(asyncio.run(roster_file()))
            except Exception as e:  # client setup or a disk error  # noqa: BLE001
                log(f"roster: {type(e).__name__}: {e}")
            # its own client: the token goes to Edelweiss only, no cookies ride along
            with httpx.Client() as push_http:
                log(edelweiss.push(store, push_http, *cfg))
    except Exception as e:  # a bad edelweiss.json; push itself never raises  # noqa: BLE001
        log(f"edelweiss: {type(e).__name__}")


def _check(store: Store, now: datetime, log: Callable[[str], None]) -> str:
    # before everything: it needs no reference file or sheet, and `now` is still the fetch time
    _outpost_step(store, now, log)
    log(
        asyncio.run(refresh_reference(store, now))
    )  # before the rest: profile, clears and union all read these files
    # Every file is re-read each check, so a cookie ambil refreshed or a fixed config is picked up.
    cookies = load_cookie(store)
    ids = json.loads((store.config_dir / "sheets.json").read_text(encoding="utf-8"))
    token = service_account_token(store.config_dir / "service-account.json")
    with httpx.Client() as http:
        sheets = HttpSheets(ids["spreadsheet_id"], token, http)
        if line := telegram.remind(store, sheets, now.astimezone(WIB), game_day(now)):
            log(line)

        text = _daily_step(store, now, log, cookies, sheets)
        # after the daily write, so a slow gacha step cannot cross the 03:00 reset
        gacha = None
        if gacha_id := ids.get("gacha_spreadsheet_id"):
            gacha = HttpSheets(gacha_id, token, http)
            _gacha_step(store, now, log, cookies, sheets, gacha)
        else:
            log("NikkeDatabase: no gacha_spreadsheet_id")
            log("RosterLog: no gacha_spreadsheet_id")
            log("EquipLog: no gacha_spreadsheet_id")
            log("CostumeDatabase: no gacha_spreadsheet_id")
        _edelweiss_step(store, now, log, cookies)
        if content_pr.in_window(now) and (
            line := content_pr.run_once(store, game_day(now), log, sheets=gacha)
        ):
            log(line)
        return text


def _content_command(store: Store, now: datetime, log: Callable[[str], None]) -> str:
    """The `/content` reply. Runs on the poller thread, so it re-reads config and has its own sheet client."""
    if not (store.config_dir / "content.json").exists():
        return "content check is off"
    ids = json.loads((store.config_dir / "sheets.json").read_text(encoding="utf-8"))
    token = service_account_token(store.config_dir / "service-account.json")
    with httpx.Client() as http:
        gacha_id = ids.get("gacha_spreadsheet_id")
        gacha = HttpSheets(gacha_id, token, http) if gacha_id else None
        line = content_pr.run_once(store, game_day(now), log, sheets=gacha, manual=True)
    log(line)
    return line


def watch(
    store: Store,
    *,
    sleep=time.sleep,
    clock=lambda: datetime.now(WIB),
    once: bool = False,
) -> None:
    """`shiniri-cli watch`: check now, then at every :59 WIB, forever, with a raid sync at the ticks between.
    A failed check or sync is logged, never fatal.
    Stopped on Ctrl+C or SIGTERM: logs `stopped` and returns."""

    def log(msg: str) -> None:
        print(f"{wib_timestamp(clock())} {msg}", flush=True)

    if cfg := telegram.load_config(store):
        telegram.start_poller(
            store,
            telegram.Bot(*cfg),
            log,
            lambda: _content_command(store, clock(), log),
        )
    try:
        tick = None  # startup: a full check
        while True:
            if tick is None or tick.minute == 59:
                try:
                    msg = _check(store, clock(), log)
                # missing config, bad key file, anything: log it and try next hour
                except Exception as e:  # noqa: BLE001
                    msg = f"check failed: {type(e).__name__}: {e}"
                log(msg)
            else:
                _raid_sync(store, tick, log)
            if once:
                return
            tick = next_tick(clock())
            sleep(max(0.0, (tick - clock()).total_seconds()))
    except KeyboardInterrupt:
        log("stopped")
