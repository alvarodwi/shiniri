"""The shell's commands: tables, parsing, completion."""

import re
import shlex
from dataclasses import dataclass

from prompt_toolkit.completion import NestedCompleter
from prompt_toolkit.document import Document

from ..union.queries import QueryError

COMMANDS: dict[str, tuple[str, str, list[str]]] = {
    "union": (
        "union [cmd]",
        "union raid mode — help union lists its commands",
        ["union", "union s45", "union missed s44"],
    ),
    "sync": ("sync", "re-download CDN reference files", ["sync"]),
    "news": (
        "news [--force]",
        "archive patch and developer's notes, write costume release dates (--force re-downloads)",
        ["news", "news --force"],
    ),
    "banners": (
        "banners",
        "add the game calendar's new banners to data/banners.json",
        ["banners"],
    ),
    "cookie": ("cookie", "paste your Cookie header", ["cookie"]),
    "help": (
        "help [group] [cmd]",
        "list commands, or show a group or one command in detail",
        ["help", "help union", "help union hits"],
    ),
    "quit": ("quit", "leave", ["quit"]),
}
UNION_COMMANDS: dict[str, tuple[str, str, list[str]]] = {
    "fetch": ("fetch", "download seasons not stored yet (needs cookie)", ["fetch"]),
    "live": ("live", "re-download the running season", ["live"]),
    "season": ("sN | season [sN]", "season recap", ["s45", "season"]),
    "hits": (
        "hits [sN] [normal|hard] [lv<n>] [d<n>] [boss] [member]",
        "every hit, filtered, biggest first · quote names with spaces, @name for a name like a filter",
        ["hits hard hsta", "hits s45 d2 alpha", 'hits "two words"', "hits @hard"],
    ),
    "missed": (
        "missed [sN]",
        "members under 3 hits on the hard-mode day",
        ["missed", "mi s44"],
    ),
    "normal": ("normal [sN]", "who hit normal mode", ["normal s45"]),
    "top": (
        "top [sN|all] [member]",
        "most-used Nikkes in hits",
        ["top", "top all", "top s45 alpha"],
    ),
    "member": (
        "member [name]",
        "one member across seasons, with tendencies (no name = you)",
        ["member", "member alpha"],
    ),
    "members": (
        "members",
        "roster history: first/last season, arrivals and departures",
        ["members"],
    ),
    "growth": (
        "growth [name [+ name]]",
        "per season damage; with names, next to the union median",
        ["growth", "growth me + alpha"],
    ),
    "boss": (
        "boss <code>",
        "one boss across seasons (HSTA PSID ZEUS DMTR ANMI)",
        ["boss hsta"],
    ),
    "help": (
        "help [cmd]",
        "list union commands, or show one in detail",
        ["help", "help hits"],
    ),
    "back": ("back", "return to the main shell", ["back"]),
}
UNION_FOOTER = "sN alone shows that season's recap · no season = live, else latest · ! rebuilds an export"
MAIN_FOOTER = "a group name alone enters it · add a command for a one-off (union s45) · any unique prefix works"
GROUPS: dict[
    str, tuple[dict, str, str]
] = {  # name -> (commands, help footer, handler method prefix)
    "union": (UNION_COMMANDS, UNION_FOOTER, "u_"),
}


@dataclass
class Command:
    name: str
    args: list[str]
    force: bool


def parse_command(line: str, commands: dict = COMMANDS) -> Command:
    line = line.strip()
    force = line.startswith("!")
    word, _, rest = line.lstrip("!").strip().partition(" ")
    word = word.lower()
    if commands is UNION_COMMANDS and re.fullmatch(r"s\d+", word):
        return Command("season", [word, *rest.split()], force)
    if word in commands:
        name = word
    else:
        hits = [c for c in commands if c.startswith(word)] if word else []
        if len(hits) != 1:
            raise QueryError(
                f"'{word}' could be: {', '.join(hits)}"
                if hits
                else f"unknown command '{word}' — try help"
            )
        name = hits[0]
    if name in ("nikke", "growth"):
        args = [a.strip() for a in rest.split("+") if a.strip()]
    elif name == "member":
        args = [rest.strip()] if rest.strip() else []
    elif name == "hits":
        try:
            args = shlex.split(rest)  # "two words" for names with spaces
        except ValueError:
            raise QueryError("unbalanced quote") from None
    elif name == "cookie":
        args = []  # only via the hidden prompt, so the token never lands in history
    else:
        args = rest.split()
    return Command(name, args, force)


class PrefixCompleter(NestedCompleter):
    """NestedCompleter that also follows a unique prefix (`cl n cro`), the way parse_command does."""

    def get_completions(self, document, complete_event):
        text = document.text_before_cursor.lstrip()
        first = text.split()[0] if " " in text else ""
        if first and first not in self.options:
            hits = [k for k in self.options if k.startswith(first.lower())]
            if len(hits) == 1:
                text = hits[0] + text[len(first) :]
                document = Document(
                    text, len(text)
                )  # completions are relative to the cursor, so this is safe
        yield from super().get_completions(document, complete_event)
