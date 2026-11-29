import json
from pathlib import Path

from shiniri_cli import aliases


def test_an_alias_gets_the_id_of_its_game_name(store):
    ids = aliases.ids_by_name(store, {"Crown Prime": "Crown", "Ghost": "Nobody"})
    assert ids["Crown Prime"] == ids["Crown"] == "330"
    assert "Ghost" not in ids  # its target is not in the list


def test_the_file_maps_names_to_other_names():
    data = json.loads((Path(aliases.__file__).parent / "aliases.json").read_text(encoding="utf-8"))
    assert data and all(isinstance(a, str) and isinstance(t, str) and a != t for a, t in data.items())
    assert not set(data) & set(data.values())  # an alias never points at another alias
