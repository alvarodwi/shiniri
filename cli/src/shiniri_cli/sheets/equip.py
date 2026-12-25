"""EquipLog tab of the journal sheet (next to Gear): a row whenever a Nikke's equipped gear (tier and corporation type of the
four slots, raw) differs from its last logged row. The current state is the last row per nameCode; the
sheet resolves it to manufacturer-class-slot (docs/decisions/0011-equip-log-raw-state-in-sheet.md)."""

import httpx

from ..blablalink.fetch import AREA_ID, api_call
from .roster import _int, _whole, database_names, fetch_characters
from .writer import SheetsApi, SheetsError, _checked, write_rows

TAB = "EquipLog"
FORM = "cli-equip-log"
SLOTS = ("head", "arm", "torso", "leg")  # the order of the columns
HEADERS = (
    "date",
    "nameCode",
    "nikke",
    *(f"{s}{part}" for s in SLOTS for part in ("Tier", "Corp")),
)


def logged_sets(values: list[list]) -> dict[int, tuple]:
    """nameCode -> the eight values of its last row below the header; rows with any of them not a whole
    number are skipped."""
    out = {}
    for row in values[1:]:
        cells = [_whole(row[i]) if i < len(row) else None for i in [1, *range(3, 11)]]
        if None not in cells:
            out[cells[0]] = tuple(cells[1:])
    return out


def equip_set(d: dict) -> tuple | None:
    """(headTier, headCorp, armTier, ...) of one character detail; None if a value is missing or not a
    non-negative whole number."""
    out = []
    for s in SLOTS:
        for part in ("tier", "corporation_type"):
            v = d.get(f"{s}_equip_{part}")
            if not _int(v) or v < 0:
                return None
            out.append(v)
    return tuple(out)


def equip_rows(
    details: list, names: dict[int, str], logged: dict[int, tuple], day: str
) -> tuple[list[list], list[str]]:
    """Rows [day, nameCode, name, *eight values] sorted by nameCode, only where the set differs from
    `logged`, the first of a repeated name_code winning, plus a note per skipped entry (invalid, or not
    in `names`)."""
    found, notes = {}, []
    for i, d in enumerate(details):
        d = d if isinstance(d, dict) else {}
        code, eq = d.get("name_code"), equip_set(d)
        if not _int(code) or eq is None:
            notes.append(f"entry {i}")
        elif code in found:
            continue
        elif code not in names:
            found[code] = None
            notes.append(f"{code} not in NikkeDatabase")
        else:
            found[code] = eq
    rows = [
        [day, code, names[code], *eq]
        for code, eq in sorted(found.items())
        if eq is not None and eq != logged.get(code)
    ]
    return rows, notes


async def fetch_details(
    client: httpx.AsyncClient, openid: str, codes: list[int]
) -> list:
    """`data.character_details` for every code in one call (the API took 172 at once); SheetsError on a
    non-zero code or no details."""
    resp = await api_call(
        client,
        "GetUserCharacterDetails",
        {"intl_open_id": openid, "nikke_area_id": AREA_ID, "name_codes": codes},
    )
    if resp.get("code") != 0:
        raise SheetsError(
            f"code {resp.get('code')}" + (f": {resp['msg']}" if resp.get("msg") else "")
        )
    details = (resp.get("data") or {}).get("character_details")
    if not details or not isinstance(details, list):
        raise SheetsError("no character_details")
    return details


async def sync_equip_log(
    client: httpx.AsyncClient,
    openid: str,
    api: SheetsApi,
    database: SheetsApi,
    *,
    day: str,
    timestamp: str,
) -> str:
    """Append the Nikkes whose equipped gear changed in one block; the log line. Never raises."""
    try:
        characters = await fetch_characters(client, openid)
        # lv 1 included: a Nikke can wear gear whatever her level
        codes = [
            c["name_code"]
            for c in characters
            if isinstance(c, dict) and _int(c.get("name_code"))
        ]
        if not codes:
            raise SheetsError("no characters")
        details = await fetch_details(client, openid, codes)
        _checked(
            api, TAB, HEADERS
        )  # a renamed header shows up even on a run that writes nothing
        names = database_names(
            database.get_values("'NikkeDatabase'!A:B", unformatted=True)
        )
        logged = logged_sets(api.get_values(f"'{TAB}'!A:K", unformatted=True))
        rows, notes = equip_rows(details, names, logged, day)
        if rows:
            write_rows(api, TAB, HEADERS, rows, form=FORM, timestamp=timestamp)
        return f"{TAB} +{len(rows)}" + (
            f" (skipped {', '.join(notes)})" if notes else ""
        )
    except SheetsError as e:
        return f"{TAB}: {e}"
    except Exception as e:  # noqa: BLE001
        return f"{TAB}: {type(e).__name__}: {e}"
