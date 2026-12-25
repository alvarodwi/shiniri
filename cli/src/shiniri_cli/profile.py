"""Daily profile row: game-day timing, the profile requests, the row for the Progression sheet."""

import asyncio
import json
import time
from collections.abc import Awaitable, Callable
from datetime import datetime, timedelta, timezone

import httpx

from . import content_pr, edelweiss, telegram
from .fetch import (
    AREA_ID,
    AuthError,
    api_call,
    load_cookie,
    make_client,
    sync_reference,
)
from .roledata import fetch_roledata, needs_full_refresh
from .sheets import HttpSheets, SheetsError, service_account_token, write_row
from .store import Store, atomic_write

WIB = timezone(timedelta(hours=7))  # fixed offset, no DST; never the machine's zone
RESET = timedelta(hours=3)  # the game day starts at 03:00 WIB
PROFILE_TAB = "Profile"
FORM = "cli-profile"
OUTPOST_ALERT = 0.8  # storage fullness that starts the hourly Telegram message
OUTPOST_KEY = (
    "outpost"  # state.json: the last reading, {"at": unix seconds, "fullness": 0..1}
)
MAX_READING_GAP = (
    2 * 3600
)  # an older reading may have a claim in between, so it gives no rate

CORPS = {1: "elysion", 2: "missilis", 3: "tetra", 4: "pilgrim", 7: "abnormal"}
CURRENCIES = {
    98: "paidGems",
    99: "freeGems",
    1000: "battleData",
    2000: "credits",
    3000: "coreDust",
    5100: "recruitVouchers",
    5200: "advRecruitVouchers",
    11000: "silverMileage",
    12000: "goldMileage",
}
RECYCLE = {
    1001: "recyclePersonal",
    1101: "recycleAttacker",
    1102: "recycleDefender",
    1103: "recycleSupporter",
    1201: "recycleElysion",
    1202: "recycleMissilis",
    1203: "recycleTetra",
    1204: "recyclePilgrim",
    1205: "recycleAbnormal",
}
BASIC_FIELDS = {
    "level": "lv",
    "teamCombat": "team_combat",
    "nikkes": "character_count",
    "costumes": "character_costume_count",
}
CAMPAIGNS = {
    "easyCampaign": "progress_easy_campaign",
    "normalCampaign": "progress_normal_campaign",
    "hardCampaign": "progress_hard_campaign",
}
TOWERS = {
    "tribeTower": "progress_tribe_tower",
    **{
        f"{c}Tower": f"progress_{c}_tower"
        for c in ("elysion", "missilis", "tetra", "pilgrim")
    },
}
OVERCLOCK = {
    "overclockCurrent": "sim_room_overclock_current_sub_season_high_score",
    "overclockLatest": "sim_room_overclock_latest_season_high_score",
}
OUTPOST_FIELDS = {
    "synchroLevel": "synchro_level",
    "synchroSlots": "synchro_nonempty_slot_count",
    "outpostLevel": "outpost_battle_level",
}

PROFILE_HEADERS = (
    "date",
    "takenAt",
    "dailyDone",
    *BASIC_FIELDS,
    *(f"{c}Nikkes" for c in CORPS.values()),
    *CURRENCIES.values(),
    *CAMPAIGNS,
    *TOWERS,
    *OVERCLOCK,
    *OUTPOST_FIELDS,
    *RECYCLE.values(),
    "memoirs",
    "callLogs",
    "bgm",
    "data",
)


class ProfileError(Exception):
    pass


async def _get(client: httpx.AsyncClient, openid: str, name: str, key: str):
    """data[key] of one profile request; ProfileError when the answer isn't a usable one."""
    resp = await api_call(
        client, name, {"intl_open_id": openid, "nikke_area_id": AREA_ID}
    )
    value = (resp.get("data") or {}).get(key) if resp.get("code") == 0 else None
    if not value:
        raise ProfileError(f"{name}: {resp.get('msg') or 'no ' + key}")
    return value


async def fetch_daily(client: httpx.AsyncClient, openid: str) -> dict:
    return (
        await _get(client, openid, "GetUserDailyContentsProgress", "daily_progress")
    )[0]


async def fetch_profile(client: httpx.AsyncClient, openid: str) -> tuple[dict, dict]:
    basic = await _get(client, openid, "GetUserProfileBasicInfo", "basic_info")
    outpost = await _get(client, openid, "GetUserProfileOutpostInfo", "outpost_info")
    return basic, outpost


def game_day(now: datetime) -> str:
    return (now.astimezone(WIB) - RESET).date().isoformat()


def is_last_check(now: datetime) -> bool:
    return now.astimezone(WIB).strftime("%H:%M") == "02:59"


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


def wib_timestamp(now: datetime) -> str:
    return now.astimezone(WIB).strftime("%Y-%m-%d %H:%M:%S")


def stage_names(store: Store) -> dict[int, str]:
    """Stage id -> "50-36", the stage name without its " BOSS" / " HARD BOSS" / " STAGE" suffix."""
    return {
        s["id"]: s["name_localkey"]["name"].split(" ")[0]
        for s in store.load_raw("stage_list", [])
        if s.get("name_localkey", {}).get("name")
    }


def _by(items: list[dict], key: str, value: str) -> dict:
    return {i.get(key): i.get(value) for i in items or []}


def build_row(
    basic: dict,
    outpost: dict,
    *,
    day: str,
    taken_at: str,
    daily_done: bool,
    stages: dict[int, str],
) -> list:
    # A missing id writes "" so the row keeps its 47 cells; ids the game adds later are ignored.
    corps = _by(basic.get("corporation_character_counts"), "corporation_type", "count")
    money = _by(basic.get("currencies"), "type", "value")
    rooms = _by(outpost.get("recycle_room_researches"), "tid", "lv")
    relics = _by(outpost.get("memorial_counts"), "category", "count")
    return [
        day,
        f"'{taken_at}",
        daily_done,
        *(basic.get(k, "") for k in BASIC_FIELDS.values()),
        *(corps.get(t, "") for t in CORPS),
        *(int(money[t]) if t in money else "" for t in CURRENCIES),
        *(stages.get(basic.get(k), basic.get(k, "")) for k in CAMPAIGNS.values()),
        *(basic.get(k, "") for k in TOWERS.values()),
        *(basic.get(k, "") for k in OVERCLOCK.values()),
        *(outpost.get(k, "") for k in OUTPOST_FIELDS.values()),
        *(rooms.get(t, "") for t in RECYCLE),
        relics.get("HandWriting", ""),
        relics.get("CallLog", ""),
        outpost.get("jukebox_count", ""),
        sum(n for c, n in relics.items() if c not in ("HandWriting", "CallLog")),
    ]


def _guard_path(store: Store):
    return store.root / "data" / "daily.json"


def load_guard(store: Store, day: str) -> dict:
    """Today's {"day", "written", "progress"?}; anything missing, unreadable or from another day starts fresh."""
    try:
        g = json.loads(_guard_path(store).read_text(encoding="utf-8"))
    except OSError, ValueError:
        g = None
    return (
        g
        if isinstance(g, dict) and g.get("day") == day
        else {"day": day, "written": False}
    )


def _save_guard(store: Store, guard: dict) -> None:
    atomic_write(_guard_path(store), json.dumps(guard, ensure_ascii=False, indent=1))


def _tell_cookie(store: Store, day: str, guard: dict, e: AuthError) -> None:
    """One message per game day: the guard resets with the day; a failed send is retried next hour."""
    if guard.get("cookie_told"):
        return
    text = (
        f"Cookie rejected ({e}). Refresh cookie.txt, outpost alerts are down until then."
        if guard["written"]
        else f"Cookie rejected ({e}). Refresh cookie.txt before 02:59 WIB or the {day} Profile row is lost."
    )
    if telegram.notify(store, text):
        guard["cookie_told"] = True
        _save_guard(store, guard)


def outpost_message(fullness: float, at: float, last: dict | None) -> str | None:
    """The alert at `at` (unix seconds), None below the threshold. The time left comes from the rise since
    the `last` reading, and is left out when that gives no usable rate."""
    if fullness < OUTPOST_ALERT:
        return None
    if fullness >= 1:
        return "Outpost is full. Claim it."
    left = ""
    if last:
        gap, rise = at - last["at"], fullness - last["fullness"]
        if 0 < gap <= MAX_READING_GAP and rise > 0:
            hours, minutes = divmod(round((1 - fullness) * gap / rise / 60), 60)
            left = f", about {hours}h {minutes}m left"
    return f"Outpost {int(fullness * 100)}% full{left}. Claim it."


async def check_outpost(
    store: Store, now: datetime, client: httpx.AsyncClient, openid: str
) -> str:
    """One hourly outpost check, its own fetch because `check_once` stops once the day is written.
    Messages every check from the threshold until claimed. Returns the log line."""
    try:
        fullness = (await fetch_daily(client, openid))[
            "outpost_battle_storage_fullness"
        ]
    except AuthError as e:
        day = game_day(now)
        _tell_cookie(store, day, load_guard(store, day), e)
        return f"outpost: cookie rejected: {e}"
    except ProfileError as e:
        return f"outpost: {e}"
    at = now.timestamp()
    line = f"outpost: {int(fullness * 100)}%"
    if text := outpost_message(fullness, at, store.state().get(OUTPOST_KEY)):
        line += " · reminded" if telegram.notify(store, text) else " · send failed"
    store.mark(OUTPOST_KEY, {"at": at, "fullness": fullness})
    return line


async def check_once(
    store: Store,
    now: datetime,
    client: httpx.AsyncClient,
    openid: str,
    write: Callable[[list, str], str | None],
    clears: Callable[[], Awaitable[str]] | None = None,
) -> str:
    """One hourly check. `write(row, day)` returns the range written, or None when the sheet already has
    the day. `clears()` runs once the day is written and its text joins the log line. Returns the log
    line; never raises for an expected failure, so the loop keeps going."""
    day = game_day(now)
    guard = load_guard(store, day)
    if guard["written"]:
        return f"game day {day}: already written"
    try:
        progress = await fetch_daily(client, openid)
        guard["progress"] = progress
        _save_guard(
            store, guard
        )  # before the profile fetch, so a later failure keeps it
        points = progress.get("daily_mission_received_points", 0)
        done = points >= 100
        if not done and not is_last_check(now):
            return f"game day {day}: not done ({points}/100)"
        basic, outpost = await fetch_profile(client, openid)
        stages = stage_names(store)
        row = build_row(
            basic,
            outpost,
            day=day,
            taken_at=wib_timestamp(now),
            daily_done=done,
            stages=stages,
        )
        written = write(row, day)
        guard["written"] = True
        _save_guard(store, guard)
        if written is None:
            msg = f"game day {day}: already in the sheet"
        else:
            msg = f"game day {day}: wrote {written}" + (
                "" if done else f" (daily not done, {points}/100)"
            )
        if not stages:
            msg += " (stage_list missing)"
        return msg + await _run_clears(clears)
    except AuthError as e:
        _tell_cookie(store, day, guard, e)
        return f"game day {day}: cookie rejected: {e}"
    except (ProfileError, SheetsError) as e:
        return f"game day {day}: {e}"
    except httpx.HTTPError as e:
        return f"game day {day}: {type(e).__name__}"


async def _run_clears(clears: Callable[[], Awaitable[str]] | None) -> str:
    if clears is None:
        return ""
    try:
        return " · " + await clears()
    # the profile row is already safe; tomorrow's run picks up missed clears
    except Exception as e:  # noqa: BLE001
        return f" · clears: {type(e).__name__}: {e}"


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
    from .union import fetch_union

    async with make_client(cookies) as client:
        got = await fetch_union(store, client, now.timestamp(), live_only=True)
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


def _check(store: Store, now: datetime, log: Callable[[str], None]) -> str:
    # before everything: it needs no reference file or sheet, and `now` is still the fetch time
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
    log(
        asyncio.run(refresh_reference(store, now))
    )  # before the rest: profile, clears and union all read these files
    # Every file is re-read each check, so a cookie ambil refreshed or a fixed config is picked up.
    from . import costume_sheet, equip_sheet, nikke_sheet, roster_sheet
    from .clear_sheet import sync_clears  # clear_sheet imports WIB from here
    from .union_sheet import sync_union

    cookies = load_cookie(store)
    ids = json.loads((store.config_dir / "sheets.json").read_text(encoding="utf-8"))
    token = service_account_token(store.config_dir / "service-account.json")
    with httpx.Client() as http:
        sheets = HttpSheets(ids["spreadsheet_id"], token, http)
        if line := telegram.remind(store, sheets, now.astimezone(WIB), game_day(now)):
            log(line)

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
                    clears = await sync_clears(
                        store, client, sheets, timestamp=wib_timestamp(now), log=log
                    )
                    union = await sync_union(
                        store,
                        client,
                        sheets,
                        timestamp=wib_timestamp(now),
                        now=now.timestamp(),
                        log=log,
                    )
                    return f"{clears} · {union}"

                return await check_once(
                    store, now, client, cookies["game_openid"], write, clears=sheet_sync
                )

        text = asyncio.run(
            go()
        )  # after the daily write, so a slow gacha step cannot cross the 03:00 reset
        gacha = None
        if gacha_id := ids.get(
            "gacha_spreadsheet_id"
        ):  # never raises: a failure is its own line
            gacha = HttpSheets(gacha_id, token, http)
            log(
                nikke_sheet.sync_nikke_database(
                    store, gacha, timestamp=wib_timestamp(now)
                )
            )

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
        else:
            log("NikkeDatabase: no gacha_spreadsheet_id")
            log("RosterLog: no gacha_spreadsheet_id")
            log("EquipLog: no gacha_spreadsheet_id")
            log("CostumeDatabase: no gacha_spreadsheet_id")
        try:
            if cfg := edelweiss.load_config(store):  # off and silent without config
                from .union import fetch_guild_members

                async def roster_file() -> str:
                    async with make_client(cookies) as client:
                        return await fetch_guild_members(store, client, now.timestamp())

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
        if content_pr.in_window(now) and (
            line := content_pr.run_once(store, game_day(now), log, sheets=gacha)
        ):
            log(line)
        return text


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
        telegram.start_poller(store, telegram.Bot(*cfg), log)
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
