"""Paths, raw JSON storage, and everything derived from it."""

import csv
import io
import json
import os
import re
import threading
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

SOURCES = ("campaign", "tower")
# raw file names follow the CDN file names, minus the version suffix
LEVELS = {"campaign": "stage_list", "tower": "tower_list"}
OLD_NAMES = {
    "nikke": "nikke_list_en",
    "historical_roster": "character_id_map",
    "campaign_level": "stage_list",
    "tower_level": "tower_list",
}
SCOPES = ("union",)


@dataclass
class Result:
    scope: str
    columns: list[str]
    rows: list[list]
    summary: str = ""


def format_dupes(grade: int, core: int) -> str:
    if grade < 3:
        return f"LB{grade}"
    return "MLB" if core == 0 else f"C{core}"


# `watch`'s check and the `/union` poller thread both write state.json and season files
_STATE_LOCK = threading.Lock()


def atomic_write(path: Path, text: str, encoding: str = "utf-8") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f"{path.name}.{threading.get_ident()}.tmp")  # one per thread
    tmp.write_text(text, encoding=encoding, newline="")
    os.replace(tmp, path)


def _utc_time(ts) -> datetime | None:
    # UTC, so the sheet's WIB conversion never depends on the machine's zone
    if ts in (None, "", "0", 0):
        return None
    try:
        return datetime.fromtimestamp(int(ts), UTC)
    except TypeError, ValueError, OSError, OverflowError:
        return None


def export_name(command: str, args: list[str]) -> str:
    # only [a-z0-9_] so names like "anis: star" are valid Windows filenames;
    # "__" between parts (never produced inside one) keeps "rapi + red hood" apart from "rapi: red hood"
    return "__".join(
        re.sub(r"[^a-z0-9]+", "_", p.lower()).strip("_") for p in [command, *args]
    )


def scopes_to_wipe(synced: set[str] = frozenset()) -> set[str]:
    # union shows Nikke names and takes the live season from raid_list
    return (
        {"union"}
        if synced & {"nikke_list_en", "character_id_map", "raid_list"}
        else set()
    )


def write_csv(path: Path, header: list[str], rows: list[list]) -> None:
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(rows)
    atomic_write(path, buf.getvalue(), encoding="utf-8-sig")


def unknown_nikkes(rows: list[list], first_slot: int) -> list[str]:
    """The `NIKKE_<tid>` fallback names in the slot cells (`row[first_slot:]`), sorted and unique."""
    return sorted(
        {
            c
            for r in rows
            for c in r[first_slot:]
            if isinstance(c, str) and re.fullmatch(r"NIKKE_\w+", c)
        }
    )


@dataclass
class Store:
    root: Path

    @property
    def raw_dir(self) -> Path:
        return self.root / "data" / "raw" / "json"

    @property
    def parsed_dir(self) -> Path:
        return self.root / "data" / "parsed" / "csv"

    @property
    def exports_dir(self) -> Path:
        return self.root / "data" / "exports"

    @property
    def config_dir(self) -> Path:
        return self.root / "config"

    def load_raw(self, name: str, default: Any = None) -> Any:
        path = self.raw_dir / f"{name}.json"
        if not path.exists():
            return default
        return json.loads(path.read_text(encoding="utf-8"))

    def save_raw(self, name: str, obj: Any) -> None:
        atomic_write(
            self.raw_dir / f"{name}.json", json.dumps(obj, ensure_ascii=False, indent=1)
        )

    def load_clears(self, source: str) -> dict[str, dict]:
        return self.load_raw(f"{source}_clears", {})

    def save_clears(self, source: str, clears: dict) -> None:
        self.save_raw(f"{source}_clears", clears)

    def _nikkes(self):
        roster = {
            r["id"]: r for r in self.load_raw("character_id_map", []) if "id" in r
        }
        by_rid, by_id = {}, {}
        for n in self.load_raw("nikke_list_en", []):
            if isinstance(n, dict):
                by_rid.setdefault(n.get("resource_id"), n)
                by_id.setdefault(n.get("id"), n)

        def lookup(tid) -> tuple[dict, dict | None]:
            """(nikke_list entry or {}, character_id_map entry or None) for a lineup tid."""
            r = roster.get(tid)
            n = by_rid.get(r.get("resource_id")) if r else None
            return n or by_id.get(tid) or {}, r

        return lookup, by_id

    def nikke_lookup(self):
        """tid -> {"name", "element"}, the same join clear lineups use."""
        lookup, _ = self._nikkes()

        def info(tid) -> dict:
            n, _ = lookup(tid)
            return {
                "name": (n.get("name_localkey") or {}).get("name") or f"NIKKE_{tid}",
                "element": ((n.get("element_id") or {}).get("element") or {}).get(
                    "element"
                ),
            }

        return info

    def build_clears(self, sources: tuple[str, ...] = SOURCES) -> list[dict]:
        """Join raw clears with the reference files into flat rows, one per clear."""
        lookup, _ = self._nikkes()
        stages = {}
        for s in self.load_raw("stage_list", []):
            stages[("campaign", s["id"])] = {
                "mode": s.get("chapter_mod", ""),
                "chapter": s.get("chapter_id", 1) - 1,
                "floor": None,
                "stage_name": (s.get("name_localkey") or {}).get("name", ""),
                "recommended_cp": s.get("standard_battle_power", 0),
            }
        for s in self.load_raw("tower_list", []):
            stages[("tower", s["stage_id"])] = {
                "mode": str(s.get("tower_type", "")).capitalize(),
                "chapter": None,
                "floor": s.get("floor"),
                "stage_name": f"{s.get('floor')}F",
                "recommended_cp": s.get("standard_battle_power", 0),
            }

        clears = []
        for source in sources:
            raw = self.load_clears(source)
            for key in sorted(raw, key=int):
                stage_id = int(key)
                meta = stages.get(
                    (source, stage_id),
                    {
                        "mode": "",
                        "chapter": None,
                        "floor": None,
                        "stage_name": "",
                        "recommended_cp": 0,
                    },
                )
                cleared_at = _utc_time(raw[key].get("cleared_at"))
                base = {
                    "source": source,
                    "stage_id": stage_id,
                    "mode": meta["mode"],
                    "chapter": meta["chapter"],
                    "floor": meta["floor"],
                    "cleared_at": cleared_at,
                }
                team = []
                for u in sorted(
                    raw[key].get("list") or [], key=lambda u: u.get("slot", 0)
                ):
                    tid = u.get("tid")
                    n, r = lookup(tid)
                    team.append(
                        {
                            **base,
                            "slot": u.get("slot"),
                            "tid": tid,
                            "name": (n.get("name_localkey") or {}).get("name")
                            or f"NIKKE_{tid}",
                            "dupe": format_dupes(r.get("grade", 0), r.get("core", 0))
                            if r
                            else "N/A",
                            "level": u.get("lv"),
                            "cp": u.get("combat") or 0,
                            "element": (
                                (n.get("element_id") or {}).get("element") or {}
                            ).get("element"),
                            "weapon": (
                                (n.get("shot_id") or {}).get("element") or {}
                            ).get("weapon_type"),
                            "burst": n.get("use_burst_skill"),
                            "manufacturer": n.get("corporation"),
                        }
                    )
                levels = [u["level"] for u in team if u["level"] is not None]
                synchro = (
                    str(levels[0])
                    if levels and len(set(levels)) == 1
                    else ", ".join(map(str, levels))
                )
                clears.append(
                    {
                        **base,
                        "stage_name": meta["stage_name"],
                        "recommended_cp": meta["recommended_cp"],
                        "team_cp": sum(u["cp"] for u in team),
                        "synchro_level": synchro,
                        "team": team,
                    }
                )
        return clears

    def state(self) -> dict[str, Any]:
        """When fetch / sync last ran. Lives outside raw/ so it never marks raw as changed."""
        path = self.root / "data" / "state.json"
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}

    def mark(self, event: str, value: Any = None) -> None:
        with _STATE_LOCK:  # read-modify-write: another thread's key must not be lost
            state = self.state()
            state[event] = value or datetime.now().strftime("%Y-%m-%d %H:%M")
            atomic_write(self.root / "data" / "state.json", json.dumps(state))

    def export_path(self, scope: str, name: str) -> Path:
        return self.exports_dir / scope / f"{name}.csv"

    def write_export(self, path: Path, result) -> None:
        write_csv(path, result.columns, result.rows)
        if result.summary:
            atomic_write(path.with_suffix(".summary.txt"), result.summary)

    def read_export(self, path: Path):
        if not path.exists():
            return None
        with open(path, encoding="utf-8-sig", newline="") as f:
            lines = list(csv.reader(f))
        if not lines:  # damaged or truncated: treat as missing so it gets rebuilt
            return None
        header, *rows = lines
        summary = path.with_suffix(".summary.txt")
        return Result(
            path.parent.name,
            header,
            rows,
            summary.read_text(encoding="utf-8") if summary.exists() else "",
        )

    def wipe_exports(self, scopes: set[str]) -> None:
        for scope in scopes:
            for f in (self.exports_dir / scope).glob("*"):
                f.unlink()

    def migrate(self) -> list[str]:
        """One-time moves: old root-level files into data/raw/json, old raw names to CDN names."""
        done = []
        for old_name, name in OLD_NAMES.items():
            new = self.raw_dir / f"{name}.json"
            for old in (
                self.root / f"{old_name}.json",
                self.raw_dir / f"{old_name}.json",
            ):
                if old.exists() and not new.exists():
                    new.parent.mkdir(parents=True, exist_ok=True)
                    os.replace(old, new)
                    done.append(f"moved {old.name} → data/raw/json/{new.name}")
        for source in SOURCES:
            legacy = self.root / f"test_{source}_clear_history.json"
            if not legacy.exists() or (self.raw_dir / f"{source}_clears.json").exists():
                continue
            records = json.loads(legacy.read_text(encoding="utf-8"))
            clears = {
                str(r["stage_id"]): {
                    "cleared_at": r.get("cleared_at_timestamp"),
                    "list": [
                        {
                            "slot": u.get("slot"),
                            "tid": u.get("tid"),
                            "lv": u.get("level"),
                            "combat": u.get("combat_power"),
                        }
                        for u in r["team_lineup"]
                    ],
                }
                for r in records
                if r.get("team_lineup")
            }
            self.save_clears(source, clears)
            done.append(
                f"converted {legacy.name} → {source}_clears.json ({len(clears)} clears)"
            )
        return done
