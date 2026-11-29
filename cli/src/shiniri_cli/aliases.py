"""Other spellings of NIKKE names. aliases.json maps a name as a patch note or the owner's NikkeDatabase writes
it to the name in the game's list (`nikke_list_en`), which is what the data files use (collab NIKKEs are
shortened there: `Ada`, not `Ada Wong`). Add a line there for each name that doesn't match; nothing is
guessed."""

import json
from pathlib import Path

from .store import Store

ALIASES: dict[str, str] = json.loads((Path(__file__).parent / "aliases.json").read_text(encoding="utf-8"))


def ids_by_name(store: Store, aliases: dict[str, str] = ALIASES) -> dict[str, str]:
    """resource id of each name in the game's list, and of each alias of one. An alias of a name the list
    doesn't have is left out."""
    ids = {n["name_localkey"]["name"]: str(n["resource_id"]) for n in store.load_raw("nikke_list_en", [])}
    return ids | {a: ids[t] for a, t in aliases.items() if t in ids}
