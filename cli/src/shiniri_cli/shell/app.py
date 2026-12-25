"""The interactive shell: help, rendering, prompt loop."""

import asyncio
import re
import sys
import time
from datetime import datetime
from pathlib import Path

import httpx
from prompt_toolkit.completion import WordCompleter
from rich.console import Console
from rich.markup import escape
from rich.table import Table

from ..blablalink.fetch import (
    AuthError,
    load_cookie,
    make_client,
    save_cookie,
    sync_reference,
)
from ..blablalink.roledata import fetch_roledata, needs_full_refresh
from ..content import banners, news
from ..gametime import WIB, game_day
from ..store import Result, Store, export_name, scopes_to_wipe
from ..union import queries as uq
from ..union.data import CODES, UnionError, build_union, fetch_union, write_union_parsed
from ..union.queries import QueryError
from .commands import (
    COMMANDS,
    GROUPS,
    MAIN_FOOTER,
    UNION_COMMANDS,
    UNION_FOOTER,
    Command,
    PrefixCompleter,
    parse_command,
)


class App:
    def __init__(self, store: Store, console: Console):
        self.store, self.out = store, console
        self.mode = "main"
        for line in store.migrate():
            self.out.print(f"[cyan]{line}[/]")
        self._load_union()
        union_csv = store.parsed_dir / "union_hits.csv"
        # watch refreshes the season files and the name / season lists in the background
        sources = [
            *(store.raw_dir / "union").glob("*.json"),
            *(
                store.raw_dir / f"{n}.json"
                for n in ("nikke_list_en", "character_id_map", "raid_list")
            ),
        ]
        union_times = [f.stat().st_mtime for f in sources if f.exists()]
        if not union_csv.exists():
            write_union_parsed(store, self.union)
        elif union_times and max(union_times) > union_csv.stat().st_mtime:
            write_union_parsed(store, self.union)
            store.wipe_exports({"union"})
        self._completer = self._build_completer()

    def _load_union(self) -> None:
        try:
            me = load_cookie(self.store).get("game_openid")
        except FileNotFoundError, ValueError:
            me = None
        self.union = build_union(self.store, me, time.time())

    def _build_completer(self):
        seasons = {f"s{n}" for n in self.union.seasons}
        names = sorted(set(self.union.names.values()))
        codes = {c.lower() for c in CODES}
        union = {
            **{name: None for name in UNION_COMMANDS},
            **{s: None for s in seasons},
            "hits": seasons | codes | {"normal", "hard"} | set(names),
            "member": WordCompleter(names, ignore_case=True, sentence=True),
            "growth": WordCompleter(names, ignore_case=True, sentence=True),
            "top": seasons | {"all"},
            "missed": seasons,
            "normal": seasons,
            "season": seasons,
            "boss": codes,
            "help": set(UNION_COMMANDS),
        }
        groups = {"union": union}
        self._group_completers = {
            g: PrefixCompleter.from_nested_dict(d) for g, d in groups.items()
        }
        return PrefixCompleter.from_nested_dict(
            {
                **{name: None for name in COMMANDS},
                **groups,
                "help": {g: set(cmds) for g, (cmds, _, _) in GROUPS.items()}
                | {c: None for c in COMMANDS if c not in GROUPS},
            }
        )

    def completer(self):
        return self._group_completers.get(self.mode, self._completer)

    def prompt(self) -> str:
        return f"{self.mode}> " if self.mode in GROUPS else "> "

    # --- plumbing -------------------------------------------------------
    def refresh(self, synced: set[str] = frozenset()) -> None:
        scopes = scopes_to_wipe(synced=set(synced))
        if not scopes:
            return
        self._load_union()
        write_union_parsed(self.store, self.union)
        self.store.wipe_exports(scopes)
        self._completer = self._build_completer()
        self.out.print(
            f"[dim]rebuilt parsed csv · cleared exports: {', '.join(sorted(scopes))}[/]"
        )

    def status(self) -> str:
        return f"synced {self.store.state().get('sync', 'never')}"

    def execute(self, line: str) -> bool:
        if not line.strip().lstrip("!").strip():  # a bare ! is as empty as a blank line
            return True
        try:
            if self.mode in GROUPS:
                commands, _, prefix = GROUPS[self.mode]
                word = line.strip().lower()
                if word and "quit".startswith(word):
                    self.mode = "main"
                    return True
                cmd = parse_command(line, commands)
                if cmd.name == "back":
                    self.mode = "main"
                else:
                    getattr(self, prefix + cmd.name)(cmd)
                return True
            cmd = parse_command(line)
            if cmd.name == "quit":
                return False
            getattr(self, f"do_{cmd.name}")(cmd)
        except (QueryError, ValueError) as e:
            self.out.print(f"[red]{e}[/]")
        except OSError as e:
            self.out.print(
                f"[red]can't use {e.filename or 'a file'} — is it open in Excel? ({e.strerror or e})[/]"
            )
        except KeyboardInterrupt:
            self.out.print("[yellow]cancelled[/]")
        except Exception as e:  # noqa: BLE001
            self.out.print(f"[red]{type(e).__name__}: {e}[/]")
        return True

    def _show(
        self, scope: str, name: str, args: list[str], force: bool, run, cache=True
    ) -> None:
        """Serve the search from its export file, or run it and write one. `cache=False` (live data) does neither."""
        path = self.store.export_path(scope, export_name(name, args))
        cached = None if force or not cache else self.store.read_export(path)
        result = cached or run()
        if not cached and cache:
            self.store.write_export(path, result)
        self.render(result)
        rel = path.relative_to(self.store.root)
        self.out.print(
            f"[dim]{'cached · !' + name + ' to rebuild · ' if cached else ''}{rel}[/]"
        )

    def render(self, result: Result) -> None:
        if not result.rows and result.summary:
            pass  # the summary says why it's empty
        elif not result.rows:
            self.out.print("[yellow]no matching rows[/]")
        else:
            table = Table(*result.columns, header_style="bold magenta")
            for row in result.rows:
                table.add_row(*(escape(str(v)) for v in row))
            self.out.print(table)
        if result.summary:
            self.out.print(f"[bold]{escape(result.summary)}[/]")

    # --- actions --------------------------------------------------------
    def do_help(self, cmd: Command) -> None:
        group = parse_command(cmd.args[0]).name if cmd.args else None
        if group in GROUPS:
            commands, footer, _ = GROUPS[group]
            self._help(commands, cmd.args[1:], footer)
        else:
            self._help(COMMANDS, cmd.args, MAIN_FOOTER)

    def _help(self, commands: dict, args: list[str], footer: str) -> None:
        if args:
            usage, desc, examples = commands[parse_command(args[0], commands).name]
            self.out.print(f"[bold]{escape(usage)}[/]\n  {desc}")
            for ex in examples:
                self.out.print(f"  [green]> {ex}[/]")
            return
        table = Table(show_header=False, box=None)
        for usage, desc, _ in commands.values():
            table.add_row(f"[bold]{escape(usage)}[/]", desc)
        self.out.print(table)
        self.out.print(f"[dim]{footer}[/]")

    # --- groups ---------------------------------------------------------
    def _enter_group(self, cmd: Command) -> None:
        """`clear` enters the group; `clear progress` runs one command and stays on main."""
        commands, footer, prefix = GROUPS[cmd.name]
        if not cmd.args:
            self.mode = cmd.name
            self._help(commands, [], footer)
            return
        if cmd.args[0].lower() == "quit":
            return
        sub = parse_command(("!" if cmd.force else "") + " ".join(cmd.args), commands)
        if sub.name != "back":
            getattr(self, prefix + sub.name)(sub)

    do_union = _enter_group

    def u_help(self, cmd: Command) -> None:
        self._help(UNION_COMMANDS, cmd.args, UNION_FOOTER)

    def _member(self, name: str) -> str:
        if name.lower() == "me" and self.union.me:
            return self.union.me
        return uq.resolve_member(self.union, name)

    def union_search(self, cmd: Command) -> None:
        if (
            self.union.live
        ):  # watch refreshes the running season's file while the shell is open
            self._load_union()
        u, a, name = self.union, cmd.args, cmd.name
        n = None
        if not u.seasons:
            raise QueryError("no union data yet — run sync, then union fetch")
        season_arg = (
            a[0]
            if a and re.fullmatch(r"s\d+", a[0].lower()) and name != "member"
            else None
        )
        rest = a[1:] if season_arg else a
        if name in ("season", "missed", "normal") and rest:
            raise QueryError("usage: " + UNION_COMMANDS[name][0])
        if (
            name == "hits"
        ):  # members as openids: export names keep only [a-z0-9], so CJK names would collide
            rest = [
                self._member(f[1:])
                if f.startswith("@")
                else f.lower()
                if uq.is_filter(f)
                else self._member(f)
                for f in rest
            ]
        if name in ("season", "missed", "normal", "hits"):
            n = uq.pick_season(u, season_arg)
            key = [f"s{n}", *rest]
            run = {
                "season": lambda: uq.recap(u, n),
                "missed": lambda: uq.missed(u, n),
                "normal": lambda: uq.normal(u, n),
                "hits": lambda: uq.hits(u, n, rest),
            }[name]
        elif name == "top":
            everything = bool(rest) and rest[0].lower() == "all"
            rest = rest[1:] if everything else rest
            n = None if everything else uq.pick_season(u, season_arg)
            who = self._member(" ".join(rest)) if rest else None
            key = ["all" if n is None else f"s{n}", *([who] if who else [])]
            run = lambda: uq.top(u, n, who)
        elif name == "member":
            if a:
                who = self._member(a[0])
            elif u.me:
                who = u.me
            else:
                raise QueryError(
                    "no cookie saved, so I don't know which member is you — give a name"
                )
            key = [who]
            run = lambda: uq.member(u, who)
        elif name == "members":
            key, run = [], lambda: uq.members(u)
        elif name == "growth":
            who = [self._member(x) for x in a]
            key, run = who, lambda: uq.growth(u, who)
        else:  # boss
            if len(a) != 1:
                raise QueryError("usage: " + UNION_COMMANDS["boss"][0])
            key, run = a, lambda: uq.boss(u, a[0])
        # a query over the running season is never cached; ended seasons keep their export files
        live = u.live is not None and (n is None or n == u.live)
        self._show("union", name, key, cmd.force, run, cache=not live)

    u_season = u_hits = u_missed = u_normal = u_top = u_member = u_members = (
        u_growth
    ) = u_boss = union_search

    def u_fetch(self, cmd: Command) -> None:
        self._union_fetch(live_only=False)

    def u_live(self, cmd: Command) -> None:
        self._union_fetch(live_only=True)

    def _union_fetch(self, live_only: bool) -> None:
        if self.store.load_raw("raid_list") is None:
            raise QueryError("no season list yet — run sync first")
        try:
            cookies = load_cookie(self.store)
        except FileNotFoundError:
            raise QueryError("no cookie saved — run cookie first") from None

        async def run():
            async with make_client(cookies) as client:
                return await fetch_union(self.store, client, time.time(), live_only)

        results, interrupted = {}, False
        try:
            with self.out.status("fetching union seasons…"):
                results = asyncio.run(run())
        except AuthError:
            self.out.print("[red]cookie rejected (game not login) — run cookie[/]")
        except UnionError as e:
            self.out.print(f"[red]{escape(str(e))}[/]")
        except KeyboardInterrupt:
            self.out.print("[yellow]fetch interrupted — seasons so far are saved[/]")
            interrupted = True
        finally:
            for n, status in sorted(results.items()):
                colour = fetch_colour(status)
                self.out.print(f"[{colour}]s{n}: {status}[/]")
            if live_only and not results and not interrupted:
                self.out.print("[yellow]no union raid running right now[/]")
            if interrupted or "saved" in results.values():
                self._load_union()
                write_union_parsed(self.store, self.union)
                self.store.wipe_exports({"union"})
                self._completer = self._build_completer()

    def do_cookie(self, cmd: Command) -> None:
        from prompt_toolkit import prompt

        header = prompt("paste the Cookie header: ", is_password=True)
        save_cookie(self.store, header)
        self.out.print("[green]cookie saved to config/cookie.txt[/]")

    def do_sync(self, cmd: Command) -> None:
        async def run():
            async with httpx.AsyncClient() as client:
                return await sync_reference(self.store, client), await fetch_roledata(
                    self.store,
                    client,
                    force=cmd.force
                    or needs_full_refresh(self.store, game_day(datetime.now(WIB))),
                )

        results, roledata_line = asyncio.run(run())
        if any(not s.startswith("failed") for s in results.values()):
            self.store.mark("sync")
        for name, status in results.items():
            colour = {"changed": "green", "unchanged": "dim"}.get(status, "red")
            self.out.print(f"[{colour}]{name}: {status}[/]")
        self.out.print(f"[dim]{roledata_line}[/]")
        changed = {n for n, s in results.items() if s == "changed"}
        self.refresh(synced=changed)

    def do_news(self, cmd: Command) -> None:
        if cmd.args not in ([], ["--force"]):
            raise QueryError("usage: " + COMMANDS["news"][0])

        async def run(status):
            async with httpx.AsyncClient() as client:
                return await news.update(
                    self.store,
                    client,
                    force=bool(cmd.args),
                    progress=lambda n, total: status.update(f"article {n}/{total}"),
                )

        with self.out.status("listing news…") as status:
            saved, failed = asyncio.run(run(status))
        self.out.print(f"saved {saved} articles")
        if failed:  # a gap could make a rerun look like the first release
            self.out.print(f"[red]{failed} failed, no CSV written — run news again[/]")
            return
        if not news.stored_costumes(self.store):
            raise QueryError("no costume data yet — run sync first")
        path = news.write_release_csv(self.store)
        self.out.print(f"[dim]{path.relative_to(self.store.root)}[/]")

    def do_banners(self, cmd: Command) -> None:
        if cmd.args:
            raise QueryError("usage: " + COMMANDS["banners"][0])

        async def run():
            async with (
                httpx.AsyncClient() as client
            ):  # no game cookies: the calendar is public
                return await banners.update(self.store, client)

        with self.out.status("reading the calendar…"):
            added = asyncio.run(run())
        self.out.print(f"added {added} banners")


def fetch_colour(status: str) -> str:
    """`union fetch` status colour: every "kept …" variant is a success, not a failure."""
    return (
        "green" if status == "saved" else "dim" if status.startswith("kept") else "red"
    )


def utf8(stream):
    # Windows falls back to cp1252 when output isn't a UTF-8 terminal; it can't print → or ·
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="replace")
    return stream


def main(root: Path) -> None:

    from prompt_toolkit import PromptSession
    from prompt_toolkit.completion import DynamicCompleter
    from prompt_toolkit.history import FileHistory

    console = Console(file=utf8(sys.stdout))
    store = Store(root)
    app = App(store, console)
    history = root / "data" / ".history"
    history.parent.mkdir(parents=True, exist_ok=True)
    session = PromptSession(
        history=FileHistory(str(history)),
        completer=DynamicCompleter(app.completer),
        bottom_toolbar=lambda: app.status(),
    )
    console.print("[bold magenta]shiniri-cli[/]  " + app.status())
    app.do_help(Command("help", [], False))
    while True:
        try:
            p = app.prompt()
            line = session.prompt(p)
        except KeyboardInterrupt:
            continue
        except EOFError:
            break
        if line.strip():
            console.clear()  # visible screen only; scrollback keeps long results reachable
            console.print(f"[dim]{escape(p + line)}[/]")
        if not app.execute(line):
            break
