import json

import publish_banners
import pytest


def test_export_keeps_the_site_fields_of_nikke_banners_only(store, tmp_path):
    entry = {
        "kind": "nikke",
        "resourceId": "330",
        "name": "Crown",
        "start": "2026-11-19",
        "end": "2026-12-02",
        "source": "calendar",
    }
    costume = {
        "kind": "costume",
        "resourceId": "330",
        "name": "Crown",
        "costume": "Naked King",
        "start": "2026-11-19",
        "end": "2026-12-02",
        "source": "calendar",
        "type": "BoxGachaEvent",
    }
    (store.root / "data" / "banners.json").write_text(
        json.dumps([entry, costume]), encoding="utf-8"
    )
    out = tmp_path / "out" / "banners.json"
    out.parent.mkdir()
    out.write_text(
        json.dumps([{k: v for k, v in costume.items() if k != "source"}]),
        encoding="utf-8",
    )  # an old one
    assert publish_banners.publish(store, out) == 1
    assert json.loads(out.read_text(encoding="utf-8")) == [
        {k: v for k, v in entry.items() if k != "source"}
    ]


def test_no_data_file_is_an_error_and_writes_nothing(store, tmp_path):
    out = tmp_path / "banners.json"
    with pytest.raises(FileNotFoundError):
        publish_banners.publish(store, out)
    assert not out.exists()


def test_publish_keeps_the_committed_history(store, tmp_path):
    old = {
        "kind": "nikke",
        "resourceId": "352",
        "name": "Helm",
        "start": "2022-11-10",
        "end": "2022-11-23",
    }
    new = {
        "kind": "nikke",
        "resourceId": "530",
        "name": "Sky",
        "start": "2026-11-19",
        "end": "2026-12-02",
        "source": "calendar",
    }
    (store.root / "data" / "banners.json").write_text(
        json.dumps([new]), encoding="utf-8"
    )
    out = tmp_path / "banners.json"
    out.write_text(json.dumps([old]), encoding="utf-8")
    assert publish_banners.publish(store, out) == 2
    assert json.loads(out.read_text(encoding="utf-8")) == [
        old,
        {k: v for k, v in new.items() if k != "source"},
    ]
    assert publish_banners.publish(store, out) == 2  # a rerun adds nothing


def test_no_data_file_keeps_the_committed_file(store, tmp_path):
    out = tmp_path / "banners.json"
    old = {
        "kind": "nikke",
        "resourceId": "352",
        "name": "Helm",
        "start": "2022-11-10",
        "end": "2022-11-23",
    }
    out.write_text(json.dumps([old]), encoding="utf-8")
    assert publish_banners.publish(store, out) == 1
    assert json.loads(out.read_text(encoding="utf-8")) == [old]
