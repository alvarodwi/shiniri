import json
import subprocess
import threading
from datetime import datetime

import pytest

from shiniri_cli.store import Store
from shiniri_cli.watch import content_pr

ENTRY = {
    "kind": "nikke",
    "resourceId": "530",
    "name": "Sky",
    "start": "2026-11-19",
    "end": "2026-12-02",
}


def git(cwd, *args):
    return subprocess.run(
        ["git", *args], cwd=cwd, check=True, capture_output=True, text=True
    ).stdout


@pytest.fixture
def env(tmp_path):
    seed = tmp_path / "seed"
    (seed / "ui" / "public").mkdir(parents=True)
    (seed / "ui" / "public" / "banners.json").write_text("[]\n")
    (seed / "ui" / "public" / "news").mkdir()
    (seed / "ui" / "public" / "news" / "index.json").write_text("[]\n")
    (seed / "cli").mkdir()
    (seed / "cli" / "keep").write_text("x")
    git(seed, "init", "-b", "develop")
    git(seed, "-c", "user.name=t", "-c", "user.email=t@t", "add", "-A")
    git(seed, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-m", "seed")
    origin = tmp_path / "origin.git"
    git(tmp_path, "clone", "--bare", str(seed), str(origin))
    checkout = tmp_path / "checkout"
    git(tmp_path, "clone", str(origin), str(checkout))
    git(checkout, "config", "user.name", "t")
    git(checkout, "config", "user.email", "t@t")
    store = Store(checkout / "cli")
    (store.root / "data").mkdir(exist_ok=True)
    store.config_dir.mkdir(exist_ok=True)
    (store.config_dir / "content.json").write_text("{}")
    (store.root / "data" / "banners.json").write_text(json.dumps([ENTRY]))
    return store, origin


@pytest.fixture(autouse=True)
def no_outside_config(monkeypatch):
    for name in (
        "EDELWEISS_URL",
        "EDELWEISS_INGEST_TOKEN",
        "TELEGRAM_BOT_TOKEN",
        "TELEGRAM_CHAT_ID",
    ):
        monkeypatch.delenv(name, raising=False)


@pytest.fixture(autouse=True)
def fake_art(monkeypatch):
    async def main_async(root, store, kinds):
        (root / "x").mkdir(parents=True, exist_ok=True)
        (root / "x" / f"{kinds[0]}.webp").write_bytes(b"W")
        return 0

    monkeypatch.setattr(content_pr.assets, "main_async", main_async)


async def no_fetch(store):
    return "fetched"


def test_new_banner_pushes_one_commit_with_only_public_files(env):
    store, origin = env
    line = content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
    assert line == "content: pushed chore/content-2026-12-03"
    assert (
        git(origin, "log", "-1", "--format=%s", "chore/content-2026-12-03").strip()
        == "chore: content 2026-12-03"
    )
    files = git(
        origin, "diff", "--name-only", "develop", "chore/content-2026-12-03"
    ).split()
    assert files and all(f.startswith("ui/public/") for f in files)
    assert not (store.root / "data" / "content-worktree").exists()


def test_no_change_makes_no_commit(env, monkeypatch):
    store, origin = env

    async def no_art(root, store, kinds):
        return 0

    monkeypatch.setattr(content_pr.assets, "main_async", no_art)
    (store.root / "data" / "banners.json").write_text("[]")
    assert (
        content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
        == "content: nothing new"
    )
    assert "chore/content-2026-12-03" not in git(origin, "branch")


def test_same_day_rerun_does_nothing(env):
    store, origin = env
    content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
    assert content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch) == ""
    assert (
        git(origin, "rev-list", "--count", "develop..chore/content-2026-12-03").strip()
        == "1"
    )


def test_failure_is_a_line_and_one_retry(env):
    store, _ = env

    async def down(store):
        raise OSError("down")

    assert content_pr.run_once(store, "2026-12-03", fetch_fn=down).startswith(
        "content: OSError"
    )
    assert content_pr.run_once(store, "2026-12-03", fetch_fn=down).startswith(
        "content: OSError"
    )
    assert content_pr.run_once(store, "2026-12-03", fetch_fn=down) == ""  # out of tries


def test_off_without_config(env):
    store, _ = env
    (store.config_dir / "content.json").unlink()
    assert content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch) == ""


def sent(monkeypatch):
    msgs = []
    monkeypatch.setattr(content_pr.telegram, "load_config", lambda store: ("t", 1))
    monkeypatch.setattr(
        content_pr.telegram.Bot, "send_message", lambda self, text: msgs.append(text)
    )
    return msgs


def test_pr_url_is_sent_when_gh_works(env, monkeypatch):
    store, _ = env
    msgs = sent(monkeypatch)
    calls = []

    def gh(args, cwd):
        calls.append(args[1])
        return (
            "" if args[1] == "list" else "https://github.com/alvarodwi/shiniri/pull/9\n"
        )

    content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch, gh=gh)
    assert calls == [
        "list",
        "list",
        "create",
    ]  # open content PR check, this branch's PR, create
    assert "pull/9" in msgs[0]


def test_compare_link_when_gh_fails(env, monkeypatch):
    store, _ = env
    msgs = sent(monkeypatch)

    def gh(args, cwd):
        raise FileNotFoundError("gh")

    content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch, gh=gh)
    assert "compare/develop...chore/content-2026-12-03" in msgs[0]


def test_telegram_failure_after_push_keeps_the_day_done(env, monkeypatch):
    store, _ = env
    monkeypatch.setattr(content_pr.telegram, "load_config", lambda store: ("t", 1))

    def boom(self, text):
        raise OSError("down")

    monkeypatch.setattr(content_pr.telegram.Bot, "send_message", boom)
    line = content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: ""
    )
    assert line.startswith("content: pushed chore/content-2026-12-03, telegram OSError")
    assert content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch) == ""


def test_art_lands_in_the_commit(env):
    store, origin = env
    content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
    assert "ui/public/img/x/si.webp" in git(
        origin, "diff", "--name-only", "develop", "chore/content-2026-12-03"
    )


def test_failed_boss_art_only_logs_and_the_pr_goes_on(env, monkeypatch, capsys):
    store, _ = env

    async def boss_down(root, store, kinds):
        if kinds == ("boss",):
            return 1
        (root / "x").mkdir(parents=True, exist_ok=True)
        (root / "x" / "si.webp").write_bytes(b"W")
        return 0

    monkeypatch.setattr(content_pr.assets, "main_async", boss_down)
    line = content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
    assert line == "content: pushed chore/content-2026-12-03"
    assert "boss art failed" in capsys.readouterr().out


def test_nikke_art_call_covers_full(env, monkeypatch):
    store, _ = env
    calls = []

    async def record(root, store, kinds):
        calls.append(kinds)
        (root / "x").mkdir(parents=True, exist_ok=True)
        (root / "x" / f"{kinds[0]}.webp").write_bytes(b"W")
        return 0

    monkeypatch.setattr(content_pr.assets, "main_async", record)
    content_pr.run_once(store, "2026-12-03", fetch_fn=no_fetch)
    assert calls == [("si", "mi", "full"), ("boss",)]


def test_failed_art_is_a_failed_try_and_pushes_nothing(env, monkeypatch):
    store, origin = env
    msgs = sent(monkeypatch)

    async def bad(root, store, kinds):
        return 0 if kinds == ("boss",) else 1  # only the Nikke art fails

    monkeypatch.setattr(content_pr.assets, "main_async", bad)
    line = content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: ""
    )
    assert (
        line.startswith("content: RuntimeError") and "art failed" in line and not msgs
    )
    assert "chore/content-2026-12-03" not in git(origin, "branch")
    assert content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: ""
    ).startswith("content: RuntimeError")
    assert "art failed" in msgs[0]  # the last try tells the owner


def test_open_content_pr_blocks_and_tells_once(env, monkeypatch):
    store, origin = env
    msgs = sent(monkeypatch)
    url = "https://github.com/alvarodwi/shiniri/pull/7"
    line = content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: url
    )
    assert line == f"content: new NIKKE waits, PR open: {url}"
    assert "chore/content-2026-12-03" not in git(origin, "branch")
    assert url in msgs[0]
    content_pr.run_once(store, "2026-12-04", fetch_fn=no_fetch, gh=lambda a, c: url)
    assert len(msgs) == 1


class Sheet:
    def __init__(self, nikke=()):
        self.tabs = {"'NikkeDatabase'!I:I": [["resourceId"], *[[r] for r in nikke]]}

    def get_values(self, range_, unformatted=False):
        return self.tabs[range_]


def test_waits_silently_until_the_sheet_has_the_row(env):
    store, origin = env
    assert content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: "", sheets=Sheet()
    ).startswith("content: waiting for the sheet: NikkeDatabase Sky")
    for _ in range(3):  # not a try: more than TRIES checks still wait
        assert "waiting" in content_pr.run_once(
            store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: "", sheets=Sheet()
        )
    assert "chore/content-2026-12-03" not in git(origin, "branch")
    line = content_pr.run_once(
        store,
        "2026-12-03",
        fetch_fn=no_fetch,
        gh=lambda a, c: "",
        sheets=Sheet(nikke=[530.0]),
    )
    assert line == "content: pushed chore/content-2026-12-03"


def test_a_costume_alone_opens_no_pr(env):
    store, _ = env
    for typ in (None, "EventPass"):  # gacha or pass: either only nudges roledata
        entry = {
            "kind": "costume",
            "resourceId": "280",
            "name": "Rosanna",
            "costume": "Veiled Peony",
            "start": "2026-12-03",
            "end": "2999-01-01",
        }
        (store.root / "data" / "banners.json").write_text(
            json.dumps([entry | ({"type": typ} if typ else {})])
        )
        assert (
            content_pr.run_once(
                store,
                "2026-12-03",
                fetch_fn=no_fetch,
                gh=lambda a, c: "",
                sheets=Sheet(),
            )
            == "content: nothing new"
        )


def test_telegram_hears_once_after_a_day_of_waiting(env, monkeypatch):
    store, _ = env
    messages = sent(monkeypatch)
    content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: "", sheets=Sheet()
    )
    store.mark("content_wait", "2026-12-01 00:00")
    content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: "", sheets=Sheet()
    )
    content_pr.run_once(
        store, "2026-12-03", fetch_fn=no_fetch, gh=lambda a, c: "", sheets=Sheet()
    )
    assert len(messages) == 1 and "NikkeDatabase Sky" in messages[0]


def test_content_pr_runs_from_20_wib_to_the_end_of_the_game_day():
    at = lambda h, m=0: content_pr.in_window(datetime(2026, 12, 3, h, m))
    assert not at(3) and not at(19, 59)
    assert at(20) and at(23, 59) and at(2, 59)


DAY = "2026-12-31"


def check(store, **kw):
    kw = {"fetch_fn": no_fetch, "gh": lambda a, c: ""} | kw
    return content_pr.run_once(store, DAY, **kw)


async def down(store):
    raise OSError("down")


def set_banners(store, *entries):
    (store.root / "data" / "banners.json").write_text(json.dumps(entries))


def add_note(store, id_, title):
    store.save_raw(
        f"news/{id_}",
        {
            "content_id": id_,
            "title": title,
            "pub_timestamp": "1798430400",  # 2026-12-28
            "content": "<p>x</p>",
        },
    )


def test_nothing_new_keeps_looking_until_the_banner_appears(env):
    store, _ = env
    set_banners(store)
    for _ in range(3):
        assert check(store) == "content: nothing new"
    set_banners(store, ENTRY)
    assert check(store) == f"content: pushed chore/content-{DAY}"
    assert check(store) == ""


def test_only_failures_use_up_the_tries(env):
    store, _ = env
    set_banners(store)
    assert "OSError" in check(store, fetch_fn=down)
    assert check(store) == "content: nothing new"
    assert "OSError" in check(store, fetch_fn=down)
    assert check(store) == ""


def test_pending_patch_note_is_told_once(env, monkeypatch):
    store, origin = env
    msgs = sent(monkeypatch)
    set_banners(store)
    add_note(store, "n1", "Update on December 31")
    assert check(store) == "content: nothing new, told telegram"
    assert check(store) == "content: nothing new"
    assert len(msgs) == 1
    assert "pending" in msgs[0] and "Update on December 31" in msgs[0]
    assert "chore/content" not in git(origin, "branch")
    add_note(store, "n2", "Update on January 7")
    check(store)
    assert len(msgs) == 2 and "December 31" not in msgs[1]


def test_two_pending_patch_notes_share_one_message(env, monkeypatch):
    store, _ = env
    msgs = sent(monkeypatch)
    set_banners(store)
    add_note(store, "n1", "Update on December 31")
    add_note(store, "n2", "Update on January 7")
    check(store)
    assert len(msgs) == 1 and "December 31" in msgs[0] and "January 7" in msgs[0]


def test_failed_pending_message_is_sent_by_the_next_check(env, monkeypatch):
    store, _ = env
    sent(monkeypatch)
    set_banners(store)
    add_note(store, "n1", "Update on December 31")

    def boom(self, text):
        raise OSError("down")

    with monkeypatch.context() as m:
        m.setattr(content_pr.telegram.Bot, "send_message", boom)
        assert check(store) == "content: nothing new, telegram OSError: down"
    assert check(store) == "content: nothing new, told telegram"


def test_developer_note_and_carried_patch_note_are_silent(env, monkeypatch):
    store, _ = env
    msgs = sent(monkeypatch)
    set_banners(store)
    add_note(store, "d1", "Developer's Note")
    assert check(store) == "content: nothing new"
    assert not msgs
    set_banners(store, ENTRY)
    add_note(store, "n1", "Update on December 31")
    check(store)
    assert len(msgs) == 1 and msgs[0].startswith("banners +1 / news +2")


def test_manual_check_ignores_the_done_mark(env):
    store, _ = env
    set_banners(store)
    store.mark("content", DAY)
    assert check(store) == ""
    assert check(store, manual=True) == "content: nothing new"


def test_manual_check_ignores_and_keeps_the_tries(env):
    store, _ = env
    set_banners(store)
    assert "OSError" in check(store, fetch_fn=down, manual=True)
    assert "content_try" not in store.state()
    check(store, fetch_fn=down)
    check(store, fetch_fn=down)
    assert check(store) == ""
    assert "OSError" in check(store, fetch_fn=down, manual=True)
    assert check(store, manual=True) == "content: nothing new"
    assert store.state()["content_try"] == f"{DAY}|2"


def test_manual_check_with_an_open_pr_leaves_the_day_open(env):
    store, _ = env
    url = "https://github.com/alvarodwi/shiniri/pull/7"
    assert url in check(store, gh=lambda a, c: url, manual=True)
    assert check(store) == f"content: pushed chore/content-{DAY}"


def test_one_check_at_a_time(env):
    store, _ = env
    set_banners(store)
    lines = []
    hourly = threading.Thread(target=lambda: lines.append(check(store)))
    with content_pr._LOCK:
        assert check(store, manual=True) == "content: a check is already running"
        hourly.start()
        hourly.join(0.2)
        assert hourly.is_alive() and not lines  # waits instead of skipping
    hourly.join(30)
    assert lines == ["content: nothing new"]


@pytest.mark.parametrize(
    ("cfg", "reminded"),
    [('{"url": "https://e", "token": "t"}', True), (None, False), ("{bad", False)],
)
def test_edelweiss_image_reminder(env, monkeypatch, cfg, reminded):
    store, _ = env
    msgs = sent(monkeypatch)
    if cfg:
        (store.config_dir / "edelweiss.json").write_text(cfg)
    assert check(store) == f"content: pushed chore/content-{DAY}"
    assert "compare/develop" in msgs[0]
    assert ("After merging, sync Edelweiss images." in msgs[0]) is reminded
