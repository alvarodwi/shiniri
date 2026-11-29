import json

import pytest
import publish_banners


def test_export_keeps_the_site_fields_only(store, tmp_path):
    entry = {"kind": "costume", "resourceId": "330", "name": "Crown", "costume": "Naked King",
             "start": "2026-11-19", "end": "2026-12-02", "source": "calendar"}
    (store.root / "data" / "banners.json").write_text(json.dumps([entry]), encoding="utf-8")
    out = tmp_path / "out" / "banners.json"
    assert publish_banners.publish(store, out) == 1
    assert json.loads(out.read_text(encoding="utf-8")) == [{k: v for k, v in entry.items() if k != "source"}]


def test_no_data_file_is_an_error_and_writes_nothing(store, tmp_path):
    out = tmp_path / "banners.json"
    with pytest.raises(FileNotFoundError):
        publish_banners.publish(store, out)
    assert not out.exists()
