"""NIKKE names that don't match the game's list. aliases.json maps a name as a patch note or the owner's
NikkeDatabase writes it to a resource id. The game list (`nikke_list_en`) shortens collab names (`Ada`, not
`Ada Wong`) and has two units called `Rei`, so a name can't always tell the unit; the id can. Add a line for
each name that doesn't resolve; nothing is guessed. An alias wins over the list."""

import json
from pathlib import Path

from .store import Store

ALIASES: dict[str, str] = json.loads((Path(__file__).parent / "aliases.json").read_text(encoding="utf-8"))


def ids_by_name(store: Store, aliases: dict[str, str] = ALIASES) -> dict[str, str]:
    """Resource id of each name in the game's list and of each alias. An alias whose id is not in the list
    is left out."""
    nikkes = store.load_raw("nikke_list_en", [])
    ids = {n["name_localkey"]["name"]: str(n["resource_id"]) for n in nikkes}
    known = {str(n["resource_id"]) for n in nikkes}
    return ids | {a: rid for a, rid in aliases.items() if rid in known}
