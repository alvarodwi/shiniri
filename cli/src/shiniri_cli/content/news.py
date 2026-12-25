"""Official NIKKE patch notes and developer's notes: raw responses under data/raw/json/news/ (the source of
truth), a Markdown copy of each under data/parsed/news/, and each costume's first release date read from the
patch notes. Other news is not downloaded."""

import asyncio
import re
from datetime import date, datetime
from pathlib import Path

import httpx
from markdownify import MarkdownConverter

from ..blablalink.roledata import costume_entries, raw_name, resource_ids
from ..store import Store, atomic_write, write_csv

BASE = "https://na-community.playerinfinite.com/api/gpts.information_feeds_svr.InformationFeedsSvr/"
HEADERS = {
    "Content-Type": "application/json;charset=utf-8",
    "X-GameId": "16",
    "X-AreaId": "na",
    "X-Source": "pc_web",
    "X-Language": "en",
    "Origin": "https://nikke-en.com",
    "Referer": "https://nikke-en.com/",
}
LABELS = ((308, 494), (309, 496), (309, 892))  # IMPORTANT, NEWS, NOTICE
PAGE = 50
MONTHS = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
]
# Full or short: "January", "Jan", "Jan.", "Sept"
MONTH = (
    r"\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?"
    r"|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?"
)
# "Update on <Month Day>" with whatever tail, plus the 2022 note announced as "Notice on Server Update on ..."
PATCH_NOTE = re.compile(rf"\s*(?:notice on server )?update on {MONTH} (\d{{1,2}})")
DEV_NOTE = re.compile(r"developer.?s? notes?\b")
TITLE_MONTH = re.compile(rf"{MONTH} (\d{{4}})")
# The first date after "duration:" or "opening time:", never the end date after " to ".
START = re.compile(
    rf"(?:duration|opening time) ?:(?:(?! to ).){{0,60}}?{MONTH} (\d{{1,2}})(?!\d)(?:, (\d{{4}}))?"
)
MISSION_START = re.compile(r"update at \d\d:\d\d (\d\d)/(\d\d)")  # 2022 notes
HEADING = re.compile(r"(?m)^(?=\d{1,2}\.)")


def markdown_dir(store: Store) -> Path:
    return store.root / "data" / "parsed" / "news"


class _Converter(MarkdownConverter):
    def convert_strong(self, el, text, parent_tags):
        # Word splits one bold run into sibling <strong>s; a whitespace-only one must keep its space
        return (
            text
            if text and not text.strip(" ")
            else super().convert_strong(el, text, parent_tags)
        )

    convert_b = convert_strong


def markdown(article: dict) -> str:
    html = re.sub(
        r"(?is)<(head|style|script)\b.*?</\1>", "", article.get("content") or ""
    )
    body = _Converter(heading_style="ATX").convert(html)
    # rejoin the split run: "**NIKKE****'****s**" -> "**NIKKE's**", never across lines
    body = re.sub(r"\*\*([^\S\n]*)\*\*", r"\1", body)
    return f"# {article.get('title', '')}\n\n{body}"


def _title(article: dict) -> str:
    return " ".join(article["title"].split())


def _published(article: dict) -> date:
    return datetime.fromtimestamp(int(article["pub_timestamp"])).date()


def wanted(title: str) -> bool:
    title = " ".join(title.split()).lower()
    return bool(PATCH_NOTE.match(title) or DEV_NOTE.search(title))


def update_date(article: dict) -> date | None:
    """The day a patch note is for; None for anything else."""
    if m := PATCH_NOTE.match(_title(article).lower()):
        try:
            return _date(m[1], m[2], None, _published(article))
        except ValueError:  # an impossible date such as June 31
            pass
    return None


def dev_note_month(article: dict) -> date | None:
    """The first of the month a developer's note is for (its title's month, else its publish month); None for
    anything else."""
    title = _title(article).lower()
    if not DEV_NOTE.search(title):
        return None
    if m := TITLE_MONTH.search(title):
        return date(int(m[2]), MONTHS.index(m[1][:3]) + 1, 1)
    return _published(article)


def markdown_names(articles: list[dict]) -> dict[str, str]:
    """{content_id: file name}: "<update date> <title>.md" for a patch note, "Developer note - <Month Year>.md"
    for a developer's note, with " (2)" on a repeat in publish order. Others get none."""
    names, used = {}, {}
    for a in sorted(articles, key=lambda a: (int(a["pub_timestamp"]), a["content_id"])):
        if day := update_date(a):
            stem = f"{day} {_title(a)}"
        elif month := dev_note_month(a):
            stem = f"Developer note - {month:%B %Y}"
        else:
            continue
        stem = re.sub(r'[\\/:*?"<>|]', "-", stem)  # the title is the server's text
        used[stem] = n = used.get(stem, 0) + 1
        names[a["content_id"]] = f"{stem} ({n}).md" if n > 1 else f"{stem}.md"
    return names


def _write_markdown(store: Store) -> None:
    """Rebuild data/parsed/news/ from the stored files; any other .md there is removed."""
    articles = {a["content_id"]: a for a in stored_articles(store)}
    folder = markdown_dir(store)
    kept = set()
    for id_, name in markdown_names(list(articles.values())).items():
        path, text = folder / name, markdown(articles[id_])
        kept.add(name)
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            atomic_write(path, text)
    for path in folder.glob("*.md"):
        if path.name not in kept:
            path.unlink()


def stored_articles(store: Store) -> list[dict]:
    paths = sorted((store.raw_dir / "news").glob("*.json"))
    return [store.load_raw(f"news/{p.stem}") for p in paths]


async def _post(client: httpx.AsyncClient, name: str, body: dict) -> dict:
    resp = await client.post(BASE + name, json=body, headers=HEADERS, timeout=30.0)
    resp.raise_for_status()
    answer = resp.json()
    if answer.get("code") != 0 or not isinstance(answer.get("data"), dict):
        raise ValueError(f"{name}: code {answer.get('code')} {answer.get('msg', '')}")
    return answer["data"]


async def _listed(client: httpx.AsyncClient, pause: float) -> dict[str, str]:
    """{content_id: title} across the three labels."""
    found: dict[str, str] = {}
    for primary, secondary in LABELS:
        offset, total = 0, 1
        while offset < total:
            data = await _post(
                client,
                "GetContentByLabel",
                {
                    "language": ["en"],
                    "gameid": "16",
                    "offset": offset,
                    "get_num": PAGE,
                    "ext_info_type_list": [0, 1, 2],
                    "primary_label_id": primary,
                    "secondary_label_id": secondary,
                },
            )
            items = data.get("info_content") or []
            if not items:
                break
            found.update((str(i["content_id"]), str(i.get("title", ""))) for i in items)
            offset += len(items)
            total = int(data["total_num"])
            await asyncio.sleep(pause)
    return found


async def update(
    store: Store,
    client: httpx.AsyncClient,
    *,
    force: bool = False,
    pause: float = 0.3,
    progress=None,
) -> tuple[int, int]:
    """Download the wanted articles not stored yet (all of them when `force`); (saved, failed). A failed list
    call raises."""
    listed = await _listed(client, pause)
    if not listed:
        raise ValueError("the news list is empty")
    todo = [
        i
        for i, title in listed.items()
        if wanted(title) and (force or store.load_raw(f"news/{i}") is None)
    ]
    saved = failed = 0
    for n, id_ in enumerate(todo, 1):
        try:
            if not re.fullmatch(r"\w+", id_):  # it becomes a file name
                raise ValueError(f"bad content id {id_!r}")
            data = await _post(client, "GetContentInfoById", {"father_content_id": id_})
            int(data["pub_timestamp"]), data["title"], data["content"]
            data["content_id"] = id_
            store.save_raw(f"news/{id_}", data)
            saved += 1
        except httpx.HTTPError, ValueError, KeyError, TypeError:
            failed += 1
        if progress:
            progress(n, len(todo))
        await asyncio.sleep(pause)
    _write_markdown(
        store
    )  # from the stored files, so an interrupted run is caught up here
    return saved, failed


def _norm(text: str) -> str:
    text = text.replace("\\", "").replace("*", "").replace("’", "'").replace("‘", "'")
    text = re.sub("[–—－]", "-", text).lower()
    # \s covers the non-breaking spaces
    return "\n".join(
        " ".join(line.split()) for line in text.split("\n") if line.strip()
    )


def _head(name: str) -> str:
    """ "asuka" of "asuka: wille", "queen" of "queen (makoto)"."""
    return re.split(r"(?=:| \()", name)[0]


def _mention(nikke: str, costume: str) -> re.Pattern:
    """The NIKKE and the costume named together: "Nikke - Costume" or "Nikke's limited costume, Costume".
    The notes add surnames the game data lacks ("Jill Valentine", "Asuka Shikinami Langley: Wille")."""
    name, costume = _norm(nikke), _norm(costume)
    head = _head(name)
    # "Queen (Makoto)" is "Queen (Makoto Niijima)" in the notes
    tail = re.escape(name[len(head) :]).replace(r"\)", r"(?: [a-z]+)?\)")
    who = rf"(?<!\w){re.escape(head)}(?: [a-z]+){{0,2}}?{tail}"
    link = (
        r"(?: ?[-:] ?|'s (?:(?:new|limited|special|permanent) ){0,2}costumes?,? ?\[?)"
    )
    return re.compile(rf"{who}{link}{re.escape(costume)}s?(?!\w)")


def _date(month: str | int, day: str, year: str | None, near: date) -> date:
    month = month if isinstance(month, int) else MONTHS.index(month[:3]) + 1
    if year:
        return date(int(year), month, int(day))
    # A December note can announce a January date, and the other way round.
    candidates = [date(near.year + d, month, int(day)) for d in (-1, 0, 1)]
    return min(candidates, key=lambda c: abs((c - near).days))


def _released(text: str, mention: re.Pattern, noted: date) -> date:
    """The start date stated in a section that names the costume, else the note's own date."""
    starts = []
    for block in HEADING.split(text):
        if not mention.search(block):
            continue
        if m := START.search(block):
            starts.append(_date(m[1], m[2], m[3], noted))
        for line in block.split("\n"):
            if mention.search(line) and (m := MISSION_START.search(line)):
                starts.append(_date(int(m[1]), m[2], None, noted))
    # Earlier than the note means the section is about something already running.
    return min((s for s in starts if s >= noted), default=noted)


def release_dates(
    articles: list[dict], costumes: list[tuple[int, str, str]]
) -> dict[int, tuple[str, str]]:
    """(costumeId, nikke, costumeName) -> {costumeId: (releaseDate, articleTitle)}. The first patch note with
    both names on one line decides. Blank when it does not announce the costume (a bug fix, say): any later
    announcement would be a rerun."""
    docs = [
        (a, noted, _norm(markdown(a)))
        for a in sorted(articles, key=lambda a: int(a["pub_timestamp"]))
        if (noted := update_date(a))
    ]
    out = {}
    for id_, nikke, costume in costumes:
        out[id_] = ("", "")
        if not nikke or not costume:
            continue
        mention, needle = _mention(nikke, costume), _norm(costume)
        who = re.compile(rf"(?<!\w){re.escape(_head(_norm(nikke)))}(?!\w)")
        what = re.compile(rf"(?<!\w){re.escape(needle)}s?(?!\w)")
        for a, noted, text in docs:
            if needle not in text or not any(
                what.search(line) and who.search(line) for line in text.split("\n")
            ):
                continue
            released = ""
            if mention.search(text):
                try:
                    released = _released(text, mention, noted).isoformat()
                except ValueError:  # an impossible date such as June 31
                    pass
            out[id_] = (released, _title(a))
            break
    return out


def stored_costumes(store: Store) -> list[tuple[int, str, str]]:
    """(costumeId, game nikke name, costumeName) of every costume in the stored roledata, by id."""
    names = {
        n.get("resource_id"): (n.get("name_localkey") or {}).get("name") or ""
        for n in store.load_raw("nikke_list_en", [])
        if isinstance(n, dict)
    }
    found = {}
    for rid in resource_ids(store):
        for c in costume_entries(store.load_raw(raw_name(rid), {})):
            found.setdefault(
                c["id"],
                (c["id"], names.get(rid, ""), c.get("costume_name_locale") or ""),
            )
    return [found[i] for i in sorted(found)]


def write_release_csv(store: Store) -> Path:
    costumes = stored_costumes(store)
    dates = release_dates(stored_articles(store), costumes)
    path = store.exports_dir / "costume_release_dates.csv"
    write_csv(
        path,
        ["costumeId", "costumeName", "releaseDate", "articleTitle"],
        [[id_, costume, *dates[id_]] for id_, _, costume in costumes],
    )
    return path
