import json

import httpx
import pytest

from shiniri_cli.watch import edelweiss

URL, TOKEN = "https://edel.test", "s3cret-token"


@pytest.fixture
def raw(store):
    for name in ("raid_list", "character_id_map", "nikke_list_en", "guild_members"):
        store.save_raw(name, [{"name": name}])
    for sid in ("1000046", "1000009", "1000035"):
        store.save_raw(f"union/{sid}", {"season": sid})
    return store


def run(store, status=lambda req: 204):
    calls = []

    def handler(req: httpx.Request) -> httpx.Response:
        calls.append(req)
        return httpx.Response(status(req))

    with httpx.Client(transport=httpx.MockTransport(handler)) as http:
        line = edelweiss.push(store, http, URL, TOKEN)
    return line, calls


def test_first_run_pushes_reference_files_then_seasons_oldest_first(raw):
    line, calls = run(raw)
    assert [c.url.path for c in calls] == [
        "/api/ingest/files/raid_list",
        "/api/ingest/files/character_id_map",
        "/api/ingest/files/nikke_list_en",
        "/api/ingest/files/guild_members",
        "/api/ingest/seasons/1000009",
        "/api/ingest/seasons/1000035",
        "/api/ingest/seasons/1000046",
    ]
    assert all(c.method == "PUT" for c in calls)
    assert calls[0].headers["authorization"] == f"Bearer {TOKEN}"
    assert calls[0].headers["content-type"] == "application/json"
    assert calls[4].content == (raw.raw_dir / "union" / "1000009.json").read_bytes()
    assert line == (
        "edelweiss: pushed 7 (raid_list, character_id_map, nikke_list_en,"
        " guild_members, 1000009, 1000035, 1000046)"
    )


def test_second_run_without_changes_is_up_to_date(raw):
    run(raw)
    line, calls = run(raw)
    assert calls == []
    assert line == "edelweiss: up to date"


def test_changed_season_is_pushed_again(raw):
    run(raw)
    raw.save_raw("union/1000046", {"season": "1000046", "members": [1]})
    line, calls = run(raw)
    assert [c.url.path for c in calls] == ["/api/ingest/seasons/1000046"]
    assert line == "edelweiss: pushed 1 (1000046)"


def test_failure_stops_keeps_earlier_hashes_and_retries(raw):
    line, calls = run(raw, lambda req: 401 if req.url.path.endswith("1000035") else 204)
    assert len(calls) == 6  # stopped at 1000035, 1000046 never tried
    assert line == (
        "edelweiss: pushed 5 (raid_list, character_id_map, nikke_list_en,"
        " guild_members, 1000009)"
        " · 401 on 1000035"
    )
    assert TOKEN not in line
    line, calls = run(raw)
    assert [c.url.path for c in calls] == [
        "/api/ingest/seasons/1000035",
        "/api/ingest/seasons/1000046",
    ]


def test_network_error_stops_without_raising_or_logging_the_token(raw):
    def handler(req):
        raise httpx.ConnectError(f"refused {req.headers['authorization']}")

    with httpx.Client(transport=httpx.MockTransport(handler)) as http:
        line = edelweiss.push(raw, http, URL, TOKEN)
    assert line.startswith("edelweiss: ConnectError on raid_list")
    assert TOKEN not in line
    assert "edelweiss" not in raw.state()


def test_hashes_live_in_state_json_beside_other_marks(raw):
    raw.mark("sync", "2026-12-20 10:59")
    run(raw)
    state = json.loads((raw.root / "data" / "state.json").read_text())
    assert state["sync"] == "2026-12-20 10:59"
    assert set(state["edelweiss"]) >= {"raid_list.json", "union/1000046.json"}


def test_load_config_from_file_or_env(store, monkeypatch):
    monkeypatch.delenv("EDELWEISS_URL", raising=False)
    monkeypatch.delenv("EDELWEISS_INGEST_TOKEN", raising=False)
    assert edelweiss.load_config(store) is None
    store.config_dir.mkdir(parents=True, exist_ok=True)
    (store.config_dir / "edelweiss.json").write_text(
        json.dumps({"url": URL + "/", "token": "file"})
    )
    assert edelweiss.load_config(store) == (URL + "/", "file")
    monkeypatch.setenv("EDELWEISS_INGEST_TOKEN", "env")
    assert edelweiss.load_config(store) == (URL + "/", "env")
