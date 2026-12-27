# Content PR: banners and news published by watch

Branch: `feat/content-pr` (from `develop`). CLI only. Depends on `feat/telegram-notify` for the
Telegram client; build it after that merges.

## Goal

When the game has a new banner or patch note, `watch` does what the shell's `banners` and `news`
plus `tools/publish_banners.py` and `tools/publish_news.py` do by hand, commits it to a branch,
pushes, and sends a Telegram compare link. The owner opens the PR, merges, releases.

## Non-goals

No push to `develop` or `main`. No auto release (a release stays the owner's call, root
`CLAUDE.md`). No `gh` login on the homeserver. No deleting of published notes (publish_news never
deletes).

## Design

- Fetch: reuse the shell's `banners` and `news` code paths (`banners.py`, `news.py`) from `watch`.
  Run at most once per game day, in the first check after reset, plus one retry hour later.
- Publish: call the same functions `tools/publish_banners.py` / `tools/publish_news.py` use, so the
  files are byte-identical to a manual run. Writes only `ui/public/banners.json` and
  `ui/public/news/*`.
- Git, in a separate worktree dir on the server (`cli/data/content-worktree`, gitignored), never in
  the checkout `watch` runs from:
  1. `git fetch origin develop`
  2. worktree on `chore/content-<game-day>` from `origin/develop`
  3. publish into that worktree's `ui/public/`
  4. if `git status` shows no change, stop quietly
  5. commit `chore: content <game-day>`, `git push origin chore/content-<game-day>`
  6. Telegram: "banners +N / news +M: <compare URL>"
- Auth: a deploy key with write access scoped to this one repo, set as `GIT_SSH_COMMAND` for the
  worktree only. No `gh`, no PAT.
- If the branch already exists on origin, update it (new commit) instead of failing.
- A git or network failure logs one line and notifies once; it never stops `watch`.

## Owner steps (cannot be done by the agent)

1. Create a deploy key on the server, add it to `alvarodwi/shiniri` with write access.
2. Put the key path in the CLI config.
3. Confirm the server's ssh can reach github.com.

## Steps

1. Extract a function `publish_all(store, dest) -> Summary` from the two tools so `watch` and the
   tools share it (tools become thin wrappers). Tests stay in `test_publish_banners.py` /
   `test_publish_news.py`.
2. `content_pr.py`: worktree, commit, push, notify. Inject the `run` command so tests use a local
   bare repo as `origin`.
3. Wire into `_check` behind the once-a-day guard; state in `state.json` (last game day done).
4. Tests: no change -> no commit; change -> one commit on the right branch with only
   `ui/public/**`; push failure -> logged and notified, loop continues; rerun same day -> no
   duplicate commit.
5. Docs: `cli-watch.md` (new step), `cli-tools.md` (tools now wrappers), `docs/new-patch.md` (which
   steps are now automatic, which remain: images, `NikkeDatabase` hand edits).

## Done when

A new banner in the fake game data yields a pushed branch and a Telegram link on a local bare
origin; the real run waits for the owner's deploy key.

## Risks

- Images (`tools/assets.py`, needs `cwebp`) are not covered; a banner for a new NIKKE still needs
  its art committed by hand. Say so in the Telegram message when a new NIKKE appears.
- The branch is cut from `origin/develop`; if `develop` has unreleased work, the PR is still fine
  because a release fast-forwards `main` to `develop`.
