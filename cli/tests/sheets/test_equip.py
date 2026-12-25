import asyncio

import httpx
from conftest import FakeSheets

from shiniri_cli.blablalink.fetch import AUTH_CODE
from shiniri_cli.sheets.equip import (
    HEADERS,
    equip_rows,
    equip_set,
    logged_sets,
    sync_equip_log,
)

AUDIT = {
    "'AuditLog'!A1:D1": [["savedAt", "form", "ranges", "rows"]],
    "'AuditLog'!A:A": [["savedAt"]],
}
DB = {
    "'NikkeDatabase'!A:B": [
        ["nameCode", "nikke"],
        [5011, "Rapi"],
        [5075, "Noah"],
        [1023, "Lv1"],
    ]
}  # gacha sheet
HEAD = {
    "'EquipLog'!A1:K1": [list(HEADERS)],
    "'EquipLog'!A:A": [["date"]],
    "'EquipLog'!A:K": [list(HEADERS)],
}


def detail(code, head=(10, 0), arm=(10, 0), torso=(10, 0), leg=(10, 0)):
    d = {"name_code": code}
    for slot, (tier, corp) in zip(
        ("head", "arm", "torso", "leg"), (head, arm, torso, leg)
    ):
        d[f"{slot}_equip_tier"] = tier
        d[f"{slot}_equip_corporation_type"] = corp
    return d


def test_headers_are_the_sheet_contract():
    assert HEADERS == (
        "date", "nameCode", "nikke",
        "headTier", "headCorp", "armTier", "armCorp",
        "torsoTier", "torsoCorp", "legTier", "legCorp",
    )  # fmt: skip


def test_equip_set_order_and_validation():
    assert equip_set(detail(1, head=(9, 2), leg=(0, 0))) == (9, 2, 10, 0, 10, 0, 0, 0)
    bad = detail(1)
    bad["arm_equip_tier"] = "10"
    assert equip_set(bad) is None
    assert equip_set({"name_code": 1}) is None
    bad = detail(1)
    bad["leg_equip_corporation_type"] = True
    assert equip_set(bad) is None


def test_rows_sorted_and_only_changes():
    details = [detail(5075, head=(9, 3)), detail(5011)]
    names = {5011: "Rapi", 5075: "Noah"}
    rows, notes = equip_rows(details, names, {5011: (10, 0) * 4}, "d")
    assert rows == [["d", 5075, "Noah", 9, 3, 10, 0, 10, 0, 10, 0]]
    assert notes == []


def test_a_piece_moving_back_is_logged_again():
    names = {1: "A"}
    old = (9, 2, 10, 0, 10, 0, 10, 0)
    rows, _ = equip_rows([detail(1)], names, {1: old}, "d")  # now back to all T10
    assert rows == [["d", 1, "A", *(10, 0) * 4]]


def test_bad_unknown_and_repeated_entries():
    bad = detail(2)
    del bad["head_equip_tier"]
    rows, notes = equip_rows(
        ["junk", bad, detail(9), detail(1, head=(9, 1)), detail(1)],
        {1: "A", 2: "B"},
        {},
        "d",
    )
    assert rows == [["d", 1, "A", 9, 1, 10, 0, 10, 0, 10, 0]]
    assert notes == ["entry 0", "entry 1", "9 not in NikkeDatabase"]


def test_logged_sets_last_row_wins_and_junk_skipped():
    values = [
        list(HEADERS),
        [46000, 1, "A", 10, 0, 10, 0, 10, 0, 10, 0],
        [],
        [46001, 1.0, "A", 9.0, 2, 10, 0, 10, 0, 10, 0],
        [46001, 2, "B", 10, 0, 10, 0, 10, 0],  # short row
        [46001, 3, "C", 10, "", 10, 0, 10, 0, 10, 0],
        [46001, 4, "D", 10.5, 0, 10, 0, 10, 0, 10, 0],
    ]
    assert logged_sets(values) == {1: (9, 2, 10, 0, 10, 0, 10, 0)}


def _client(*answers, seen=None):
    answers = list(answers)

    def handler(req):
        if seen is not None:
            seen.append(req)
        return httpx.Response(200, json=answers.pop(0))

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


def _chars(*pairs):
    return {
        "code": 0,
        "data": {
            "characters": [
                {"name_code": c, "lv": lv, "grade": 3, "core": 0} for c, lv in pairs
            ]
        },
    }


def _details(*ds):
    return {"code": 0, "data": {"character_details": list(ds)}}


CHARS = _chars((5011, 200), (5075, 200), (1023, 1))


def _sync(answers, values, seen=None):
    api = FakeSheets({**AUDIT, **values})  # the journal sheet
    database = FakeSheets(DB)  # the gacha sheet
    line = asyncio.run(
        sync_equip_log(
            _client(*answers, seen=seen),
            "me",
            api,
            database,
            day="2026-12-02",
            timestamp="ts",
        )
    )
    assert database.batches == []  # names are only read there
    return line, api


def test_sync_first_run_writes_all_including_lv1():
    seen = []
    line, api = _sync(
        [CHARS, _details(detail(5075, head=(9, 3)), detail(5011), detail(1023))],
        HEAD,
        seen,
    )
    assert line == "EquipLog +3"
    body = seen[1].content.decode()
    assert '"name_codes":[5011,5075,1023]' in body.replace(" ", "")  # lv 1 is asked too
    (batch,) = api.batches
    data = dict(batch)
    assert data["'EquipLog'!A2:K4"] == [
        ["2026-12-02", 1023, "Lv1", *(10, 0) * 4],
        ["2026-12-02", 5011, "Rapi", *(10, 0) * 4],
        ["2026-12-02", 5075, "Noah", 9, 3, 10, 0, 10, 0, 10, 0],
    ]


def test_sync_rerun_writes_nothing():
    last = [
        list(HEADERS),
        ["2026-12-01", 5011, "Rapi", *(10, 0) * 4],
        ["2026-12-01", 5075, "Noah", *(10, 0) * 4],
    ]
    line, api = _sync(
        [CHARS, _details(detail(5011), detail(5075))],
        {**HEAD, "'EquipLog'!A:A": [[r[0]] for r in last], "'EquipLog'!A:K": last},
    )
    assert line == "EquipLog +0" and api.batches == []


def test_sync_one_changed_slot_writes_one_row():
    last = [
        list(HEADERS),
        ["2026-12-01", 5011, "Rapi", *(10, 0) * 4],
        ["2026-12-01", 5075, "Noah", *(10, 0) * 4],
    ]
    line, _ = _sync(
        [CHARS, _details(detail(5011), detail(5075, leg=(9, 0)))],
        {**HEAD, "'EquipLog'!A:A": [[r[0]] for r in last], "'EquipLog'!A:K": last},
    )
    assert line == "EquipLog +1"


def test_sync_skipped_noted():
    line, _ = _sync([CHARS, _details(detail(5011), detail(4000))], HEAD)
    assert line == "EquipLog +1 (skipped 4000 not in NikkeDatabase)"


def test_sync_no_characters_is_failure():
    line, _ = _sync([_chars()], HEAD)
    assert line == "EquipLog: no characters"


def test_sync_details_code_not_zero():
    line, _ = _sync([CHARS, {"code": 5, "msg": "busy"}], HEAD)
    assert line == "EquipLog: code 5: busy"


def test_sync_no_details_is_failure():
    line, _ = _sync([CHARS, _details()], HEAD)
    assert line == "EquipLog: no character_details"


def test_sync_auth_error():
    line, api = _sync([{"code": AUTH_CODE, "msg": "game not login"}], HEAD)
    assert line.startswith("EquipLog: AuthError") and api.batches == []


def test_sync_header_mismatch():
    bad = {**HEAD, "'EquipLog'!A1:K1": [["date", "nameCode", "nikke", "head"]]}
    line, api = _sync([CHARS, _details(detail(5011))], bad)
    assert line.startswith("EquipLog:") and api.batches == []
