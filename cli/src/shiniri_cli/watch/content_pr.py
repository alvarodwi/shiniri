"""`watch` step: publish new banners and patch notes to a branch on origin and send a Telegram compare link.
Off without config/content.json. Never touches the checkout `watch` runs from, `develop` or `main`."""

import asyncio
import contextlib
import json
import os
import shutil
import subprocess
import threading
from collections.abc import Callable
from datetime import datetime
from pathlib import Path

import httpx

from ..content import assets, banners, news
from ..content.publish import publish_all
from ..store import Store
from . import edelweiss, telegram

REPO = "alvarodwi/shiniri"
TRIES = 2  # failed checks a game day may have
# the hourly check and `/content` (the poller thread) share data/content-worktree
_LOCK = threading.Lock()


def _exec(cmd: list[str], cwd: Path, env: dict, name: str) -> str:
    r = subprocess.run(
        cmd,
        cwd=cwd,
        env={**os.environ, **env},
        capture_output=True,
        text=True,
        check=False,
    )
    if r.returncode:
        raise RuntimeError(f"{name}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout


def run_git(args: list[str], cwd: Path, env: dict) -> str:
    return _exec(
        ["git", "-c", "core.sparseCheckout=false", *args], cwd, env, f"git {args[0]}"
    )


def run_gh(args: list[str], cwd: Path) -> str:
    return _exec(["gh", *args], cwd, {}, f"gh {args[0]}")


def open_pr(gh, root: Path, repo: str, branch: str, day: str) -> str | None:
    """The URL of the open PR for `branch` (made if none yet); None when gh is missing or fails, so the caller
    falls back to the compare link."""
    try:
        url = gh(
            [
                "pr",
                "list",
                "--repo",
                repo,
                "--head",
                branch,
                "--state",
                "open",
                "--json",
                "url",
                "--jq",
                ".[0].url",
            ],
            root,
        ).strip()
        if not url:
            url = (
                gh(
                    [
                        "pr",
                        "create",
                        "--repo",
                        repo,
                        "--base",
                        "develop",
                        "--head",
                        branch,
                        "--title",
                        f"chore: content {day}",
                        "--body",
                        "Banners and patch notes published by `watch`.",
                    ],
                    root,
                )
                .strip()
                .splitlines()[-1]
            )
        return url
    except Exception:  # noqa: BLE001
        return None


class NotReady(Exception):
    """A new banner's row is not in the sheet yet; not a failed try, the next check looks again."""


def missing_rows(fresh: list[dict], sheets) -> list[str]:
    """What the new NIKKE banners still lack in the sheet: their NikkeDatabase row (resourceId)."""
    if not fresh:
        return []
    have = {
        str(r[0]).strip().removesuffix(".0")
        for r in sheets.get_values("'NikkeDatabase'!I:I", unformatted=True)
        if r
    }
    return [
        f"NikkeDatabase {e['name']}" for e in fresh if str(e["resourceId"]) not in have
    ]


class PrOpen(Exception):
    """A content PR is still open, so a new one would only duplicate it."""


def open_content_pr(gh, root: Path, repo: str) -> str | None:
    """The URL of an open PR from a chore/content-* branch; None when there is none or gh is missing or fails."""
    try:
        out = gh(
            [
                "pr",
                "list",
                "--repo",
                repo,
                "--state",
                "open",
                "--json",
                "headRefName,url",
                "--jq",
                '.[] | select(.headRefName | startswith("chore/content-")) | .url',
            ],
            root,
        )
        return out.strip().splitlines()[0] if out.strip() else None
    except Exception:  # noqa: BLE001
        return None


async def fetch(store: Store) -> str:
    async with httpx.AsyncClient() as client:
        added = await banners.update(store, client)
        saved, failed = await news.update(store, client)
    return f"fetched {added} banners, {saved} articles" + (
        f", {failed} failed" if failed else ""
    )


def publish_branch(
    store: Store, cfg: dict, day: str, run=run_git, gh=run_gh, sheets=None
) -> tuple[str, int, int] | list[dict]:
    """Commit the new content on chore/content-<day> and push it; (branch, banners, notes), or the patch notes
    left pending when no new NIKKE is confirmed. A new NIKKE is confirmed once its banner and its art are both in.
    Art that failed raises (a failed try); an open content PR raises PrOpen."""
    root, wt, branch = (
        store.root,
        store.root / "data" / "content-worktree",
        f"chore/content-{day}",
    )
    env = (
        {"GIT_SSH_COMMAND": f'ssh -i "{cfg["deploy_key"]}" -o IdentitiesOnly=yes'}
        if cfg.get("deploy_key")
        else {}
    )
    if wt.exists():
        shutil.rmtree(wt)  # left by a crashed run
    run(["worktree", "prune"], root, env)
    run(["fetch", "origin", "develop"], root, env)
    base = "origin/develop"
    if run(
        ["ls-remote", "--heads", "origin", branch], root, env
    ).strip():  # a rerun updates it
        run(["fetch", "origin", f"{branch}:refs/remotes/origin/{branch}"], root, env)
        base = f"origin/{branch}"
    # --no-checkout + read-tree: the checkout here is sparse, and only ui/public is needed
    run(["worktree", "add", "--no-checkout", "-B", branch, str(wt), base], root, env)
    try:
        run(["read-tree", "HEAD"], wt, env)
        run(["checkout", "--", "ui/public"], wt, env)
        b, n_, fresh, patches = publish_all(store, wt / "ui" / "public")
        if not fresh:
            return patches  # news alone never opens a PR; it stays in data/ and rides the next one
        if sheets and (lack := missing_rows(fresh, sheets)):
            raise NotReady(", ".join(lack))
        img = wt / "ui" / "public" / "img"
        if asyncio.run(
            assets.main_async(root=img, store=store, kinds=("si", "mi", "full"))
        ):
            raise RuntimeError(
                "a new NIKKE, but its art failed or was skipped (see watch.log; needs cwebp)"
            )
        # boss art comes from a community site: its outage must never block a content PR
        if asyncio.run(assets.main_async(root=img, store=store, kinds=("boss",))):
            print("content: boss art failed (see the lines above); the PR goes on")
        if url := open_content_pr(gh, root, cfg.get("repo", REPO)):
            raise PrOpen(url)
        run(["add", "-A", "ui/public"], wt, env)
        if not run(["diff", "--cached", "--name-only"], wt, env).strip():
            return []
        run(["commit", "-m", f"chore: content {day}"], wt, env)
        run(["push", "origin", branch], wt, env)
        return branch, b, n_
    finally:
        # the next run clears a leftover worktree; it must not mask the push result
        with contextlib.suppress(Exception):
            run(["worktree", "remove", "--force", str(wt)], root, env)


WAIT_ALERT = 24 * 3600


def wait_notice(store: Store, lack: str) -> str:
    """Start the wait clock on the first not-ready check; once it passes 24h, tell Telegram once what is missing."""
    state = store.state()
    since = state.get("content_wait", "-")
    if since == "-":
        store.mark("content_wait")
        return ""
    if state.get("content_wait_told") == since:
        return ""
    if (
        datetime.now() - datetime.strptime(since, "%Y-%m-%d %H:%M")
    ).total_seconds() < WAIT_ALERT:
        return ""
    try:
        if tg := telegram.load_config(store):
            telegram.Bot(*tg).send_message(
                f"Content PR has waited over 24h for the sheet: {lack}"
            )
    except Exception as e:  # noqa: BLE001
        return f", telegram {type(e).__name__}: {e}"
    store.mark("content_wait_told", since)
    return ", told telegram"


def tell_pending(store: Store, patches: list[dict]) -> str:
    """Tell Telegram once about each patch note that waits for a new NIKKE banner; a failed send is tried again."""
    told = store.state().get("content_notes_told", [])
    new = [r for r in patches if r["id"] not in told]
    if not new:
        return ""
    try:
        if not (tg := telegram.load_config(store)):
            return ""
        telegram.Bot(*tg).send_message(
            "\n".join(
                [
                    "Patch note pending until the next NIKKE banner:",
                    *(f"- {r['title']}" for r in new),
                ]
            )
        )
    except Exception as e:  # noqa: BLE001
        return f", telegram {type(e).__name__}: {e}"
    store.mark("content_notes_told", told + [r["id"] for r in new])
    return ", told telegram"


def image_reminder(store: Store) -> str:
    """The push to Edelweiss carries JSON only; its images are committed copies of the ones in this PR."""
    with contextlib.suppress(Exception):  # a bad edelweiss.json must not stop the link
        if edelweiss.load_config(store):
            return "\nAfter merging, sync Edelweiss images."
    return ""


def in_window(now: datetime) -> bool:
    """From 20:00 WIB to the end of the game day (02:59). The game's maintenance has ended at 19:00 UTC+9 (17:00
    WIB), and blablalink's data lags it, so an earlier check could see the calendar ahead of the roledata."""
    return now.hour >= 20 or now.hour < 3


def run_once(
    store: Store,
    day: str,
    log: Callable[[str], None] = print,
    *,
    fetch_fn=fetch,
    run=run_git,
    gh=run_gh,
    sheets=None,
    manual: bool = False,
) -> str:
    """One log line, or '' when off, already done today or out of tries. Never raises. `manual` (`/content`)
    ignores the done mark and the tries, and doesn't wait for a check that is already running."""
    if not _LOCK.acquire(blocking=not manual):
        return "content: a check is already running"
    try:
        return _run_once(store, day, log, fetch_fn, run, gh, sheets, manual)
    finally:
        _LOCK.release()


def _run_once(
    store: Store,
    day: str,
    log: Callable[[str], None],
    fetch_fn,
    run,
    gh,
    sheets,
    manual: bool,
) -> str:
    path = store.config_dir / "content.json"
    if not path.exists():
        return ""
    state = store.state()
    tries = 0  # a manual check never counts as one
    if not manual:
        if state.get("content") == day:
            return ""
        day_, _, n = state.get("content_try", "").partition("|")
        tries = int(n) + 1 if day_ == day else 1
        if tries > TRIES:
            return ""
        store.mark("content_try", f"{day}|{tries}")

    def give_back() -> None:  # only a failure uses up a try
        if not manual:
            store.mark("content_try", f"{day}|{tries - 1}")

    try:
        cfg = json.loads(path.read_text(encoding="utf-8"))
        log(asyncio.run(fetch_fn(store)))
        try:
            done = publish_branch(store, cfg, day, run, gh, sheets)
        except NotReady as e:
            give_back()
            return f"content: waiting for the sheet: {e}" + wait_notice(store, str(e))
        except PrOpen as e:
            if not manual:  # an early `/content` must not cancel tonight's check
                store.mark("content", day)
            url = str(e)
            line = f"content: new NIKKE waits, PR open: {url}"
            if state.get("content_blocked") == url:
                return line
            store.mark(
                "content_blocked", url
            )  # once per PR: the same NIKKE stays fresh until it is merged
            try:
                if tg := telegram.load_config(store):
                    telegram.Bot(*tg).send_message(
                        f"A new NIKKE is confirmed, but {url} is still open. Merge it first."
                    )
            except Exception as te:  # noqa: BLE001
                return f"{line}, telegram {type(te).__name__}: {te}"
            return line
        store.mark("content_wait", "-")
        if isinstance(done, list):
            give_back()
            return "content: nothing new" + tell_pending(store, done)
        store.mark("content", day)
        branch, b, n_ = done
        repo = cfg.get("repo", REPO)
        link = (
            open_pr(gh, store.root, repo, branch, day)
            or f"https://github.com/{repo}/compare/develop...{branch}"
        )
        text = f"banners +{b} / news +{n_}: {link}" + image_reminder(store)
        try:  # the push is done and marked: a Telegram failure must not read as a failed run
            if tg := telegram.load_config(store):
                telegram.Bot(*tg).send_message(text)
        except Exception as e:  # noqa: BLE001
            return f"content: pushed {branch}, telegram {type(e).__name__}: {e}"
        return f"content: pushed {branch}"
    except Exception as e:  # noqa: BLE001
        line = f"content: {type(e).__name__}: {e}"
        if tries == TRIES and (tg := telegram.load_config(store)):
            with contextlib.suppress(Exception):
                telegram.Bot(*tg).send_message(line)
        return line
