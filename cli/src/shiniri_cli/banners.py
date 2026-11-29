"""Banners: the windows in which a NIKKE or a costume is on rate-up, kept in data/banners.json.

Names are the ones in NikkeDatabase. New banners come from the game's calendar (running and upcoming
ones only, never past ones) and from the patch note summaries in data/summaries/ (a one-off backfill, repeated harmlessly). An entry is never
rewritten once stored. Dates are game days, both ends included."""

import difflib
import json
import re
from datetime import UTC, date, datetime, timedelta

import httpx

from .fetch import HEADERS
from .sheets import HttpSheets, SheetsApi, service_account_token
from .store import Store, atomic_write

URL = "https://api.blablalink.com/api/ugc/direct/standalonesite/Dynamics/GetCalendarDetail"
DATE = re.compile(r"\d{4}-\d\d-\d\d")
RECRUIT = {"Special Recruit", "Limited-Time Recruitment"}  # the summary's recruit types that are banners


def _path(store: Store):
    return store.root / "data" / "banners.json"


def game_day(ts: str | int) -> str:
    """The game day (reset at 20:00 UTC) of a unix time."""
    return (datetime.fromtimestamp(int(ts), UTC) + timedelta(hours=4)).date().isoformat()


Units = dict[str, tuple[str, str]]  # lower-case NikkeDatabase name -> (resource id, manufacturer)


def _cell(row: list, i: int) -> str:
    v = row[i] if i < len(row) else ""
    return str(int(v)) if isinstance(v, float) and v == int(v) else str(v).strip()


def read_units(api: SheetsApi) -> tuple[Units, dict[str, str]]:
    """(units by name, names by resource id) from NikkeDatabase, where the owner writes each NIKKE's name. A
    name used twice finds no unit; the sweep tool reports those."""
    rows = api.get_values("'NikkeDatabase'!A:I", unformatted=True)[1:]
    names = {_cell(r, 8): _cell(r, 1) for r in rows if _cell(r, 8) and _cell(r, 1)}
    count: dict[str, int] = {}
    for n in names.values():
        count[n.casefold()] = count.get(n.casefold(), 0) + 1
    units = {
        n.casefold(): (rid, _cell(next(r for r in rows if _cell(r, 8) == rid), 3))
        for rid, n in names.items()
        if count[n.casefold()] == 1
    }
    return units, names


def gacha_sheet(store: Store, http: httpx.Client) -> HttpSheets:
    ids = json.loads((store.config_dir / "sheets.json").read_text(encoding="utf-8"))
    if not ids.get("gacha_spreadsheet_id"):
        raise ValueError("no gacha_spreadsheet_id in config/sheets.json")
    token = service_account_token(store.config_dir / "service-account.json")
    return HttpSheets(ids["gacha_spreadsheet_id"], token, http)


def _pick(units: Units, name: str, manufacturer: str = "") -> str | None:
    """The resource id of a name in NikkeDatabase. A note's manufacturer (`Tetra Line`) must fit the sheet's
    (`TETRA`), so a note's `Rei` (Abnormal) is not the free `Rei` (Tetra)."""
    rid, corp = units.get(name.casefold(), (None, ""))
    if rid and manufacturer and corp and not manufacturer.casefold().startswith(corp.casefold()):
        return None
    return rid


def _entry(kind, rid, name, start, end, source, costume=None) -> dict:
    e = {"kind": kind, "resourceId": str(rid), "name": name}
    if costume:
        e["costume"] = costume
    return e | {"start": start, "end": end, "source": source}


def from_calendar(cal: dict, names: dict[str, str]) -> list[dict]:
    """The nikke banners and costume reruns of a calendar's `data`; the rest of it (arena, raids, events,
    passes) is dropped."""
    out = []
    for item in (cal.get("character_gacha") or {}).get("items") or []:
        start, end = game_day(item["start_time"]), game_day(item["end_time"])
        out += [
            _entry("nikke", c["resource_id"], names.get(str(c["resource_id"]), c["name"]), start, end, "calendar")
            for c in item.get("characters") or []
        ]
    for item in (cal.get("skin_gacha") or {}).get("items") or []:
        if item.get("type") != "BoxGachaEvent":  # a pass or a login reward is no banner
            continue
        rid = str(item["resource_id"])
        out.append(
            _entry(
                "costume", rid, names.get(rid, ""), game_day(item["start_time"]),
                game_day(item["end_time"]), "calendar", item["costume_name"],
            )
        )  # fmt: skip
    return out


def _table(text: str, heading: str) -> list[list[str]]:
    rows, inside = [], False
    for line in text.splitlines():
        if line.startswith("## "):
            inside = line[3:].strip() == heading
        elif inside and line.startswith("|"):
            rows.append([c.strip() for c in line.strip().strip("|").split("|")])
    return rows


def _window(start: str, end: str) -> tuple[str, str] | None:
    if not (DATE.fullmatch(start) and DATE.fullmatch(end)):
        return None
    # A summary prints the JST date a banner ends, which is the game day after its last one.
    last = date.fromisoformat(end) - timedelta(days=1)
    return start, max(last.isoformat(), start)


def from_summaries(
    store: Store, units: Units, names: dict[str, str]
) -> tuple[list[dict], list[str]]:
    """(banners, names not placed, each with its closest NikkeDatabase name) from the patch note summaries.
    The stored name is the one in NikkeDatabase."""
    out, unresolved = [], set()
    for path in sorted((store.root / "data" / "summaries").glob("*.md")):
        text = path.read_text(encoding="utf-8")
        for r in _table(text, "New Nikkes"):
            if len(r) >= 8 and r[5] in RECRUIT and (w := _window(r[6], r[7])):
                if rid := _pick(units, r[0], r[2]):
                    out.append(_entry("nikke", rid, names.get(rid, r[0]), *w, "summary"))
                else:
                    unresolved.add(r[0])
        for r in _table(text, "Costumes"):
            if len(r) >= 6 and r[3] == "Costume Gacha" and (w := _window(r[4], r[5])):
                if rid := _pick(units, r[0]):
                    out.append(_entry("costume", rid, names.get(rid, r[0]), *w, "summary", r[1]))
                else:
                    unresolved.add(r[0])
    known = sorted(names.values())

    def hint(n: str) -> str:
        if n.casefold() in units:  # the name is there but the manufacturer isn't
            return f"{n} (NikkeDatabase has a {units[n.casefold()][1]} unit of that name)"
        close = difflib.get_close_matches(n, known, n=1)
        return f"{n} (closest: {close[0]})" if close else n

    return out, [hint(n) for n in sorted(unresolved)]


def _same(a: dict, b: dict) -> bool:
    """The same banner: same unit (and costume) with windows that overlap, so a day of drift between two
    sources doesn't make two. A rerun is a later window and stays its own entry."""
    return (
        (a["kind"], a["resourceId"], a.get("costume")) == (b["kind"], b["resourceId"], b.get("costume"))
        and a["start"] <= b["end"]
        and b["start"] <= a["end"]
    )


def merge(stored: list[dict], found: list[dict]) -> tuple[list[dict], int]:
    """(stored plus the new banners, how many were new). Stored entries are never changed."""
    merged = list(stored)
    for e in found:
        if not any(_same(s, e) for s in merged):
            merged.append(e)
    merged.sort(key=lambda e: (e["start"], e["kind"], e["resourceId"], e.get("costume", "")))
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


async def update(
    store: Store, client: httpx.AsyncClient, api: SheetsApi
) -> tuple[int, list[str]]:
    """Add the calendar's and the summaries' new banners to data/banners.json; (added, names not placed).
    Names come from NikkeDatabase. A failed fetch or read raises and changes nothing."""
    path = _path(store)
    stored = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    units, names = read_units(api)
    found = from_calendar(await fetch(client), names)
    old, unresolved = from_summaries(store, units, names)
    merged, added = merge(stored, found + old)  # the calendar first: its dates are exact
    if added:
        atomic_write(path, json.dumps(merged, indent=1, ensure_ascii=False) + "\n")
    return added, unresolved
