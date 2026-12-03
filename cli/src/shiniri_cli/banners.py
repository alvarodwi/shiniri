"""Banners: the windows in which a NIKKE or a costume is on rate-up, kept in data/banners.json.

They come from the game's calendar, which lists running and upcoming banners only, never past ones, so run
`banners` at least every two weeks. An entry is never rewritten once stored. Dates are game days, both ends
included. `source` says where an entry came from: `calendar`, or `summary` for the ones backfilled once from
patch note summaries (a tool since removed, see docs/decisions/0010)."""

import json
from datetime import UTC, datetime, timedelta

import httpx

from .fetch import HEADERS
from .store import Store, atomic_write

URL = "https://api.blablalink.com/api/ugc/direct/standalonesite/Dynamics/GetCalendarDetail"


def game_day(ts: str | int) -> str:
    """The game day (reset at 20:00 UTC) of a unix time."""
    return (
        (datetime.fromtimestamp(int(ts), UTC) + timedelta(hours=4)).date().isoformat()
    )


def names_by_id(store: Store) -> dict[str, str]:
    """The game list's name of each resource id."""
    return {
        str(n["resource_id"]): n["name_localkey"]["name"]
        for n in store.load_raw("nikke_list_en", [])
    }


def _entry(kind, rid, name, start, end, costume=None, type_=None) -> dict:
    e = {"kind": kind, "resourceId": str(rid), "name": name}
    if costume:
        e["costume"] = costume
        if type_:
            e["type"] = (
                type_  # how it's obtained: BoxGachaEvent, EventPass, SeasonPass, LoginEvent...
            )
    return e | {"start": start, "end": end, "source": "calendar"}


def from_calendar(cal: dict, names: dict[str, str]) -> list[dict]:
    """The nikke banners and every costume of a calendar's `data` (gacha reruns and pass or login rewards,
    told apart by `type`); the rest of it (arena, raids, events) is dropped. A costume's NIKKE is named by
    `names`."""
    out = []
    for item in (cal.get("character_gacha") or {}).get("items") or []:
        start, end = game_day(item["start_time"]), game_day(item["end_time"])
        out += [
            _entry("nikke", c["resource_id"], c["name"], start, end)
            for c in item.get("characters") or []
        ]
    for item in (cal.get("skin_gacha") or {}).get("items") or []:
        if not item.get("resource_id") or not item.get(
            "costume_name"
        ):  # an odd item never stops the run
            continue
        rid = str(item["resource_id"])
        out.append(
            _entry(
                "costume", rid, names.get(rid, ""), game_day(item["start_time"]),
                game_day(item["end_time"]), item["costume_name"], item.get("type"),
            )
        )  # fmt: skip
    return out


def _same(a: dict, b: dict) -> bool:
    """The same banner: same unit (and costume) with windows that overlap, so a day of drift between two
    sources doesn't make two. A rerun is a later window and stays its own entry."""
    return (
        (a["kind"], a["resourceId"], a.get("costume"))
        == (b["kind"], b["resourceId"], b.get("costume"))
        and a["start"] <= b["end"]
        and b["start"] <= a["end"]
    )


def merge(stored: list[dict], found: list[dict]) -> tuple[list[dict], int]:
    """(stored plus the new banners, how many were new). Stored entries are never changed."""
    merged = list(stored)
    for e in found:
        if not any(_same(s, e) for s in merged):
            merged.append(e)
    merged.sort(
        key=lambda e: (e["start"], e["kind"], e["resourceId"], e.get("costume", ""))
    )
    return merged, len(merged) - len(stored)


async def fetch(client: httpx.AsyncClient) -> dict:
    """The calendar's `data`. ValueError on anything but a good answer."""
    try:
        resp = await client.get(URL, headers=HEADERS, timeout=20.0)
        resp.raise_for_status()
        body = resp.json()
    except (httpx.HTTPError, ValueError) as e:
        raise ValueError(f"calendar not fetched: {type(e).__name__}") from e
    if body.get("code") != 0 or not isinstance(body.get("data"), dict):
        raise ValueError(f"calendar not fetched: {body.get('msg', 'bad answer')}")
    return body["data"]


async def update(store: Store, client: httpx.AsyncClient) -> int:
    """Add the calendar's new banners to data/banners.json; how many were new. A failed fetch raises and
    changes nothing."""
    path = store.root / "data" / "banners.json"
    stored = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    merged, added = merge(
        stored, from_calendar(await fetch(client), names_by_id(store))
    )
    if added:
        atomic_write(path, json.dumps(merged, indent=1, ensure_ascii=False) + "\n")
    return added
