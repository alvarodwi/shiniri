"""Icon map: item icons we know of, kept in data/icons.json, with a contact sheet to browse them.

uv run python tools/icons.py   (from cli/)

Reads the game's calendar, adds every reward it names to the map, checks each icon on the CDN and writes
data/icons.html. The map only grows; hand edits to the json survive a rerun. Writes nothing to the sheet.
"""

import asyncio
import html
import json
from pathlib import Path

import httpx

from shiniri_cli.blablalink.fetch import CDN_HEADERS, cdn_url
from shiniri_cli.content import banners
from shiniri_cli.content.assets import reason
from shiniri_cli.store import atomic_write

CHECKS_AT_ONCE = 8
ROOT = Path(__file__).resolve().parents[1]  # the cli/ folder

# The `im_` currency art found by probing icon/material/im_{1..9}001..020; none is a mold.
SEED = [
    {"module": "material", "resource_id": f"im_{n}", "name": "", "reward_type": ""}
    for n in (
        *range(1001, 1017),
        *range(3001, 3007),
        6001,
        9001,
    )
    if n not in (1003, 3003)
]


def rewards(node) -> list[dict]:
    """Every object anywhere in a calendar answer that has a module and a resource_id, as entries."""
    if isinstance(node, list):
        return [r for n in node for r in rewards(n)]
    if not isinstance(node, dict):
        return []
    found = [r for v in node.values() for r in rewards(v)]
    if all(isinstance(node.get(k), str) and node[k] for k in ("module", "resource_id")):
        found.append(
            {
                "module": node["module"],
                "resource_id": node["resource_id"],
                "name": node.get("name") or "",
                "reward_type": node.get("reward_type") or "",
            }
        )
    return found


def key(e: dict) -> tuple[str, str]:
    return e["module"], e["resource_id"]


def merge(stored: list[dict], found: list[dict]) -> tuple[list[dict], int]:
    """Entries by (module, resource_id): unseen ones are added, a blank name or type is filled, nothing else
    changes. Also how many were added. A new entry is a copy, so SEED is never written to."""
    known = {key(e): e for e in stored}
    added = 0
    for f in found:
        if (e := known.get(key(f))) is None:
            known[key(f)] = dict(f)
            added += 1
            continue
        for k in ("name", "reward_type"):
            if not e.get(k) and f.get(k):
                e[k] = f[k]
    return sorted(known.values(), key=key), added


def icon_url(e: dict) -> str:
    return cdn_url(f"icon/{e['module']}/{e['resource_id']}.webp")


async def check_head(
    client: httpx.AsyncClient, gate: asyncio.Semaphore, e: dict
) -> str | None:
    """Sets the entry's status and found. A request that fails leaves them as they were; returns why."""
    async with gate:
        try:
            resp = await client.head(icon_url(e), headers=CDN_HEADERS, timeout=30.0)
        except (httpx.HTTPError, httpx.InvalidURL) as err:
            return f"{e['module']}/{e['resource_id']}: {reason(err)}"
    ctype = resp.headers.get("content-type", "").split(";")[0].strip().lower()
    e["status"] = resp.status_code
    # a 200 page is not art (unknown site files answer that way), so the type counts too
    e["found"] = resp.status_code == 200 and ctype.startswith("image/")
    return None


PAGE = """<!doctype html>
<meta charset="utf-8">
<title>Item icons</title>
<style>
body {{ margin: 1.5rem; font: 14px system-ui, sans-serif; background: #1d1f24; color: #d8dae0; }}
main {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }}
.tile {{ margin: 0; padding: 10px; background: #272a31; border-radius: 8px; border: 2px solid transparent; }}
.tile.miss {{ border-color: #b4585a; }}
.tile img {{ display: block; width: 96px; height: 96px; object-fit: contain; background: #16181c; }}
.tile b {{ display: block; margin-top: 6px; }}
.tile small, .tile a {{ display: block; margin-top: 4px; color: #8e939e; overflow-wrap: anywhere; }}
.flag {{ color: #e08a8c; }}
</style>
<h1>Item icons ({count})</h1>
<main>
{tiles}
</main>
"""


def tile(e: dict) -> str:
    url = html.escape(icon_url(e))
    found = e.get("found")
    flag = {True: "", False: f"MISSING ({e.get('status')})", None: "not checked"}[found]
    return (
        f'<figure class="tile{" miss" if found is False else ""}">'
        f'<img src="{url}" loading="lazy" alt="">'
        f"<b>{html.escape(e['resource_id'])}</b>"
        f"<small>{html.escape(e['module'])} · {html.escape(e.get('name') or '(no name)')}</small>"
        + (f'<small class="flag">{flag}</small>' if flag else "")
        + f'<a href="{url}">{url}</a></figure>'
    )


async def run(root: Path, client: httpx.AsyncClient) -> list[str]:
    """One run against root/data/. Raises, with both files untouched, when the calendar is not good."""
    calendar = await banners.fetch(client)
    path = root / "data" / "icons.json"
    stored = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
    entries, _ = merge(stored, SEED)
    entries, new = merge(entries, rewards(calendar))
    gate = asyncio.Semaphore(CHECKS_AT_ONCE)
    failed = [
        why
        for why in await asyncio.gather(*(check_head(client, gate, e) for e in entries))
        if why
    ]
    atomic_write(path, json.dumps(entries, indent=1, ensure_ascii=False) + "\n")
    atomic_write(
        path.with_name("icons.html"),
        PAGE.format(count=len(entries), tiles="\n".join(map(tile, entries))),
    )
    found = sum(e.get("found") is True for e in entries)
    missing = sum(e.get("found") is False for e in entries)
    return [
        f"{len(entries)} entries, {new} new from the calendar, {found} found, {missing} missing",
        *(f"  not checked: {why}" for why in failed),
    ]


async def main_async(root: Path = ROOT) -> int:
    try:
        async with httpx.AsyncClient() as client:
            lines = await run(root, client)
    except (
        ValueError,
        KeyError,
        OSError,
    ) as e:  # a bad calendar, a hand edit that lost a key, an unwritable file
        print(f"icons: {type(e).__name__}: {e}")
        return 1
    print("\n".join(lines))
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main_async()))
