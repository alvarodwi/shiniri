"""Cache every Nikke skin image (si, mi, full) and boss images as webp in ui/public/img/ for committing, plus ui/public/bosses.json.

Run from cli/: `uv run python tools/assets.py [--only si|mi|full|boss ...]` (a wrapper), or by `watch`'s content PR.
Needs `cwebp` on PATH. Existing files are skipped and never deleted; delete one to refetch it.
"""

import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections.abc import Iterator
from pathlib import Path
from typing import NamedTuple

import httpx

from ..blablalink.fetch import CDN_HEADERS, cdn_url
from ..blablalink.roledata import costume_entries, missing_ids, raw_name, resource_ids
from ..store import Store, atomic_write


class Job(NamedTuple):
    url: str
    dest: Path
    args: (
        tuple[str, ...] | None
    )  # cwebp args; None = keep a webp as-is, encode anything else


QUALITY = ("-q", "82", "-m", "6")
STORE_ROOT = Path(__file__).resolve().parents[3]  # the cli/ folder
IMG_ROOT = Path(__file__).resolve().parents[4] / "ui" / "public" / "img"
NIKKE_LIST = "character/en/nikke_list_en_v2.json"
KINDS = ("si", "mi", "full", "boss")  # Nikke small, medium, full art; raid boss
# CDN path of each Nikke image kind, by resource id and skin (00 = base, then costume_index)
SKIN_PATHS = {
    "si": "character/si/si_c{:03}_{:02}_s.webp",
    "mi": "character/mi/mi_c{:03}_{:02}_s.webp",
    "full": "character/full/c{:03}_{:02}.webp",
}
BESTIARY = (
    "https://nkas.pages.dev/nk_data/beastiary_index.json"  # sic: the site spells it so
)
BOSS_IMG = "https://nkas.einkk.moe/monsters/si_{}.png"
SAFE_RID = re.compile(r"[A-Za-z0-9_]+")  # a third-party id becomes a file name
RAID_GRADES = {
    "Boss",
    "Centurion",
}  # bestiary grades of every Union Raid boss fetched so far (#88)


def cwebp(data: bytes, args: tuple[str, ...]) -> bytes:
    with tempfile.TemporaryDirectory() as d:
        src, out = Path(d) / "in", Path(d) / "out.webp"
        src.write_bytes(data)
        done = subprocess.run(
            ["cwebp", "-quiet", *args, str(src), "-o", str(out)],
            capture_output=True,
            text=True,
            check=False,
        )
        if done.returncode != 0:
            raise RuntimeError(f"cwebp: {done.stderr.strip() or done.returncode}")
        return out.read_bytes()


def reason(e: Exception) -> str:
    """One line: httpx errors can be empty (timeouts) or two lines (status errors)."""
    return f"{type(e).__name__}: {(str(e).splitlines() or [''])[0]}"


async def download(client: httpx.AsyncClient, job: Job, encode=cwebp) -> str:
    if job.dest.exists():
        return "skipped"
    tmp = job.dest.with_name(job.dest.name + ".tmp")
    try:
        resp = await client.get(job.url, headers=CDN_HEADERS, timeout=30.0)
        resp.raise_for_status()
        ctype = resp.headers.get("content-type", "").split(";")[0].strip().lower()
        if not ctype.startswith(
            "image/"
        ):  # the site answers unknown paths with 200 + HTML
            return f"failed: not an image ({ctype or 'no content-type'})"
        args = (
            job.args
            if job.args is not None
            else (None if ctype == "image/webp" else QUALITY)
        )
        data = (
            resp.content
            if args is None
            else await asyncio.to_thread(encode, resp.content, args)
        )
        job.dest.parent.mkdir(parents=True, exist_ok=True)
        tmp.write_bytes(data)
        os.replace(tmp, job.dest)
        return "new"
    except (httpx.HTTPError, httpx.InvalidURL, RuntimeError, OSError) as e:
        return f"failed: {reason(e)}"
    finally:
        tmp.unlink(missing_ok=True)


async def run(
    client: httpx.AsyncClient, jobs: list[Job], encode=cwebp, limit: int = 4
) -> dict[str, list]:
    unique: dict[Path, Job] = {}
    for job in jobs:
        unique.setdefault(
            job.dest, job
        )  # one job per file, so no two writers race on it
    gate = asyncio.Semaphore(limit)

    async def one(job):
        async with gate:
            return job.dest, await download(client, job, encode)

    out = {"new": [], "skipped": [], "failed": []}
    for dest, result in await asyncio.gather(*(one(j) for j in unique.values())):
        if result.startswith("failed: "):
            out["failed"].append((dest, result.removeprefix("failed: ")))
        else:
            out[result].append(dest)
    return out


def nikke_jobs(nikkes: list, root: Path) -> tuple[list[Job], list[str]]:
    """Jobs for every entry, plus one message per entry without a usable `resource_id`."""
    jobs, bad = [], []
    for i, n in enumerate(nikkes):
        rid = n.get("resource_id") if isinstance(n, dict) else None
        if not isinstance(rid, int) or isinstance(rid, bool):
            bad.append(f"nikke list entry {i}: bad resource_id")
            continue
        c = f"c{rid:03}"  # the site pads the id to 3 digits, the skin to 2
        jobs.append(
            Job(
                cdn_url(f"character/si/si_{c}_00_s.webp"),
                root / "nikke" / "si" / f"{c}.webp",
                None,
            )
        )
    return jobs, bad


def skins(store: Store) -> Iterator[tuple[int, int]]:
    """(resource id, skin) of every Nikke's base look and each usable costume in the stored roledata."""
    for rid in resource_ids(store):
        yield rid, 0
        for c in costume_entries(store.load_raw(raw_name(rid), {})):
            yield c["resource_id"], c["costume_index"]


def skin_jobs(store: Store, root: Path, kind: str) -> list[Job]:
    """One `kind` image per skin; base `si` icons come from the CDN Nikke list instead (`nikke_jobs`)."""
    paths = [
        SKIN_PATHS[kind].format(rid, skin)
        for rid, skin in skins(store)
        if not (kind == "si" and skin == 0)
    ]
    return [Job(cdn_url(p), root / "nikke" / kind / Path(p).name, None) for p in paths]


def boss_jobs(index: list, root: Path) -> tuple[dict, list[Job], list[str]]:
    """The `{name: {element: rid}}` lookup of entries graded in `RAID_GRADES`, a job per image, and one message per bad entry."""
    lookup, jobs, bad = {}, [], []
    for i, e in enumerate(index):
        if isinstance(e, dict) and e.get("grade") not in RAID_GRADES:
            continue
        name, rids = (
            (e.get("name"), e.get("rid")) if isinstance(e, dict) else (None, None)
        )
        if not (
            isinstance(name, str)
            and name
            and isinstance(rids, dict)
            and rids
            and all(
                isinstance(k, str) and isinstance(v, str) and SAFE_RID.fullmatch(v)
                for k, v in rids.items()
            )
        ):
            bad.append(f"bestiary entry {i}: bad name or rid")
            continue
        lookup.setdefault(name, {}).update(
            rids
        )  # element keys verbatim: the in-game property
        jobs += [
            Job(BOSS_IMG.format(r), root / "boss" / f"{r}.webp", None)
            for r in rids.values()
        ]
    return lookup, jobs, bad


async def get_list(http: httpx.AsyncClient, url: str) -> list:
    resp = await http.get(url, headers=CDN_HEADERS, timeout=30.0)
    resp.raise_for_status()
    data = resp.json()
    if not isinstance(data, list):
        raise TypeError(f"expected a list, got {type(data).__name__}")
    return data


async def main_async(
    client: httpx.AsyncClient | None = None,
    root: Path = IMG_ROOT,
    store: Store | None = None,
    kinds=KINDS,
    encode=cwebp,
) -> int:
    """Fetch the asked kinds; non-zero when any of them failed. A failed kind does not stop the others."""
    if shutil.which("cwebp") is None:
        print("cwebp not found on PATH (install the webp package)")
        return 1
    if SKIN_PATHS.keys() & set(kinds):
        store = store or Store(STORE_ROOT)
        if not resource_ids(store):
            print("no Nikke list yet; run sync first")
            return 1
        if missing := missing_ids(store):
            first = ", ".join(map(str, missing[:3]))
            print(
                f"roledata missing for {len(missing)} Nikkes (first: {first}); run sync first"
            )
            return 1
    jobs, bad = [], []
    async with client or httpx.AsyncClient() as http:
        if "si" in kinds:
            try:
                j, b = nikke_jobs(await get_list(http, cdn_url(NIKKE_LIST)), root)
                jobs, bad = jobs + j, bad + b
            except (httpx.HTTPError, TypeError, ValueError) as e:
                bad.append(
                    f"nikke list failed: {NIKKE_LIST}: {reason(e)} (site may have changed its URL scheme)"
                )
        for kind in [k for k in SKIN_PATHS if k in kinds]:  # fixed order, for the log
            jobs += skin_jobs(store, root, kind)
        if "boss" in kinds:
            try:
                lookup, j, b = boss_jobs(await get_list(http, BESTIARY), root)
                atomic_write(
                    root.parent / "bosses.json",
                    json.dumps(lookup, indent=1, ensure_ascii=False) + "\n",
                )
                jobs, bad = jobs + j, bad + b
            except (httpx.HTTPError, TypeError, ValueError) as e:
                bad.append(f"bestiary index failed: {BESTIARY}: {reason(e)}")
        out = await run(http, jobs, encode)
    failed = [f"{dest.relative_to(root)}: {why}" for dest, why in out["failed"]] + bad
    print(f"new {len(out['new'])}, skipped {len(out['skipped'])}, failed {len(failed)}")
    for line in failed:
        print(f"  {line}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main_async()))
