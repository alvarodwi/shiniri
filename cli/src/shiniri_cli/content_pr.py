"""`watch` step: publish new banners and patch notes to a branch on origin and send a Telegram compare link.
Off without config/content.json. Never touches the checkout `watch` runs from, `develop` or `main`."""

import asyncio
import json
import os
import shutil
import subprocess
from collections.abc import Callable
from pathlib import Path

import httpx

from . import assets, banners, news, telegram
from .content import publish_all
from .store import Store

TRIES = 2  # the first check after the reset, then one retry an hour later


def _exec(cmd: list[str], cwd: Path, env: dict, name: str) -> str:
    r = subprocess.run(cmd, cwd=cwd, env={**os.environ, **env}, capture_output=True, text=True, check=False)
    if r.returncode:
        raise RuntimeError(f"{name}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout


def run_git(args: list[str], cwd: Path, env: dict) -> str:
    return _exec(["git", "-c", "core.sparseCheckout=false", *args], cwd, env, f"git {args[0]}")


def run_gh(args: list[str], cwd: Path) -> str:
    return _exec(["gh", *args], cwd, {}, f"gh {args[0]}")


def open_pr(gh, root: Path, repo: str, branch: str, day: str) -> str | None:
    """The URL of the open PR for `branch` (made if none yet); None when gh is missing or fails, so the caller
    falls back to the compare link."""
    try:
        url = gh(["pr", "list", "--repo", repo, "--head", branch, "--state", "open", "--json", "url", "--jq", ".[0].url"], root).strip()
        if not url:
            url = gh(
                ["pr", "create", "--repo", repo, "--base", "develop", "--head", branch,
                 "--title", f"chore: content {day}", "--body", "Banners and patch notes published by `watch`."],
                root,
            ).strip().splitlines()[-1]
        return url
    except Exception:
        return None


async def fetch(store: Store) -> str:
    async with httpx.AsyncClient() as client:
        added = await banners.update(store, client)
        saved, failed = await news.update(store, client)
    return f"fetched {added} banners, {saved} articles" + (f", {failed} failed" if failed else "")


def publish_branch(store: Store, cfg: dict, day: str, run=run_git) -> tuple[str, int, int, bool, bool] | None:
    """Commit the new content on chore/content-<day> and push it; (branch, banners, notes, new NIKKE), or None
    when nothing changed."""
    root, wt, branch = store.root, store.root / "data" / "content-worktree", f"chore/content-{day}"
    env = {"GIT_SSH_COMMAND": f'ssh -i "{cfg["deploy_key"]}" -o IdentitiesOnly=yes'} if cfg.get("deploy_key") else {}
    if wt.exists():
        shutil.rmtree(wt)  # left by a crashed run
    run(["worktree", "prune"], root, env)
    run(["fetch", "origin", "develop"], root, env)
    base = "origin/develop"
    if run(["ls-remote", "--heads", "origin", branch], root, env).strip():  # a rerun updates it
        run(["fetch", "origin", f"{branch}:refs/remotes/origin/{branch}"], root, env)
        base = f"origin/{branch}"
    # --no-checkout + read-tree: the checkout here is sparse, and only ui/public is needed
    run(["worktree", "add", "--no-checkout", "-B", branch, str(wt), base], root, env)
    try:
        run(["read-tree", "HEAD"], wt, env)
        run(["checkout", "--", "ui/public"], wt, env)
        result = publish_all(store, wt / "ui" / "public")
        # a failed or skipped image (no cwebp) never blocks the banners; art then stays a hand step
        art_ok = asyncio.run(assets.main_async(root=wt / "ui" / "public" / "img", store=store)) == 0
        run(["add", "-A", "ui/public"], wt, env)
        if not run(["diff", "--cached", "--name-only"], wt, env).strip():
            return None
        run(["commit", "-m", f"chore: content {day}"], wt, env)
        run(["push", "origin", branch], wt, env)
        return (branch, *result, art_ok)
    finally:
        try:
            run(["worktree", "remove", "--force", str(wt)], root, env)
        except Exception:
            pass  # the next run clears a leftover worktree; it must not mask the push result


def run_once(store: Store, day: str, log: Callable[[str], None] = print, *, fetch_fn=fetch, run=run_git, gh=run_gh) -> str:
    """One log line, or '' when off or already done today. Never raises."""
    path = store.config_dir / "content.json"
    if not path.exists():
        return ""
    state = store.state()
    if state.get("content") == day:
        return ""
    day_, _, n = state.get("content_try", "").partition("|")
    tries = int(n) + 1 if day_ == day else 1
    if tries > TRIES:
        return ""
    store.mark("content_try", f"{day}|{tries}")
    try:
        cfg = json.loads(path.read_text(encoding="utf-8"))
        log(asyncio.run(fetch_fn(store)))
        done = publish_branch(store, cfg, day, run)
        store.mark("content", day)
        if not done:
            return "content: nothing new"
        branch, b, n_, fresh, art_ok = done
        repo = cfg.get("repo", "alvarodwi/shiniri")
        link = open_pr(gh, store.root, repo, branch, day) or f"https://github.com/{repo}/compare/develop...{branch}"
        text = f"banners +{b} / news +{n_}: {link}"
        if fresh and not art_ok:
            text += "\nA new NIKKE, but its art failed (see watch.log): run tools/assets.py by hand."
        try:  # the push is done and marked: a Telegram failure must not read as a failed run
            if tg := telegram.load_config(store):
                telegram.Bot(*tg).send_message(text)
        except Exception as e:
            return f"content: pushed {branch}, telegram {type(e).__name__}: {e}"
        return f"content: pushed {branch}"
    except Exception as e:
        line = f"content: {type(e).__name__}: {e}"
        if tries == TRIES and (tg := telegram.load_config(store)):
            try:
                telegram.Bot(*tg).send_message(line)
            except Exception:
                pass
        return line
