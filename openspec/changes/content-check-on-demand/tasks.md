# Tasks

Work on `feat/content-check-on-demand`, cut from `develop`.

## 1. Keep looking

- [ ] 1.1 In `content_pr.run_once`, stop marking `content` when nothing is new, and give the try back as `NotReady` does, so only failures count toward `TRIES`. Verify in `tests/watch/test_content_pr.py`: nothing new three times, then a banner, pushes on the fourth call; two failures still end the day.
- [ ] 1.2 Rewrite `openspec/specs/cli-watch/spec.md`, Notes, Content pull request, to match (what ends a day, what counts as a try). Verify every symbol it names exists.

## 2. Pending patch notes

- [ ] 2.1 Have `publish_all` / `publish_branch` report the `patch` rows that `news/index.json` gains, and when there is no new NIKKE banner send one message listing the ones not yet told. Keep the told ids in `state.json` and record them only after the send succeeds. Verify with tests for: told once, two in one message, a failed send retried, a developer's note silent.
- [ ] 2.2 Update `publish_branch`, the only caller of `publish_all`, and the tests that use its result. Verify `uv run pytest` passes.
- [ ] 2.3 Add the message and its `state.json` key to the `cli-watch` Notes.

## 3. `/content`

- [ ] 3.1 Add a manual mode to `run_once` that skips the done mark and the try limit and does not count a failure as a try. Verify with tests on a done day and after two failures.
- [ ] 3.2 Guard `run_once` with one lock, since `/content` runs on the poller thread and shares `data/content-worktree` with the hourly check. The hourly check waits for it; `/content` replies that a check is already running. Verify with a test that holds the lock.
- [ ] 3.3 Answer `/content` in `telegram.poll`. `loop.watch` passes the callback in, because `content_pr` already imports `telegram`; the callback re-reads config and builds its own gacha sheet client. Verify with tests for the reply, the off reply, an error reply, and `/union` still working.
- [ ] 3.4 Update the startup log line to name both commands, and add `/content` to the `cli-watch` Notes on Telegram. Verify `tests/watch` passes.

## 4. Edelweiss image reminder

- [ ] 4.1 In `run_once`, add the line `After merging, sync Edelweiss images.` to the pushed pull request's message when `edelweiss.load_config` finds a config. A bad `edelweiss.json` must not stop the message. Verify with tests for configured, off and a bad file.
- [ ] 4.2 Add the reminder to the `cli-watch` Notes (Content pull request), naming `scripts/sync-images.sh` in the Edelweiss repo as the step it refers to.

## 5. Integration

- [ ] 5.1 Run the Ruff and pytest checks from `cli/CLAUDE.md`, then `bun run format` from `ui/`. Verify all pass.

## Workflow follow-up

- After the merge, the owner pulls `develop` on the homeserver, restarts `watch` and sends `/content` once.
