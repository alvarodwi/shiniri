import json
from pathlib import Path

from shiniri_cli import aliases


def test_an_alias_gets_its_id_and_wins_over_the_list(store):
    ids = aliases.ids_by_name(store, {"Crown Prime": "330", "Anis": "17", "Ghost": "999"})
    assert ids["Crown Prime"] == ids["Crown"] == "330"
    assert ids["Anis"] == "17"  # the list says 50
    assert "Ghost" not in ids  # no such id in the list


def test_the_file_maps_names_to_numeric_ids():
    data = json.loads((Path(aliases.__file__).parent / "aliases.json").read_text(encoding="utf-8"))
    assert data and all(isinstance(a, str) and rid.isdigit() for a, rid in data.items())
