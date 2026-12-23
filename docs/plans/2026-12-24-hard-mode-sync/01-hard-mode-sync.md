# Sync the live raid every 10 minutes on the hard mode day

Status: ready-for-agent

## Problem

Edelweiss will show each boss's real HP left on its raid plan, from the hits `watch` pushes. `watch` pushes hourly, so on
the hard mode day that number can be an hour old unless the owner sends `/union`. The owner shouldn't have to.

Edelweiss's side is `.scratch/real-hp-left/spec.md` in its repo. Neither side waits for the other.

## What to build

`watch` gets a light **raid sync** between its hourly checks: `fetch_union(..., live_only=True)`, then `edelweiss.push`.
Nothing else from `_check` runs in it: no sheets, reference files, gacha, costumes, outpost or reminders.

- **Ticks:** :09, :19, :29, :39 and :49 WIB, so that with the hourly :59 check they are 10 minutes apart. The hourly check
  itself doesn't change.
- **Every day of a live season:** the 03:09 tick runs, just after the 03:00 reset. It notices that hard mode has started
  without waiting for 03:59, and picks up the last hits of the day before.
- **On the hard mode day:** every tick runs. That is while the stored live season's `level_info` has difficulty 2 and its
  hard mode hits, if any, are from the current game day. Hard mode lasts one game day (day 2 in seasons 42 to 47), and
  the difficulty stays 2 after it. The stored file decides, so a skipped tick makes no request.
- **After a failed 03:09 tick:** the next ticks try again until a fetch is saved, on any day of a live season (added in
  review: otherwise a failed 03:09 hid the start of hard mode until 03:59).
- **Otherwise** the tick does nothing and logs nothing.
- Only when Edelweiss is configured, as with the hourly live fetch. The push uses its own `httpx.Client()`, so no cookies
  go to Edelweiss.
- A failed raid sync is logged and never stops the loop. The next tick tries again.
- A check that runs past a tick skips it: the next tick is worked out from the time after the check.

A sync is about 4 blablalink calls, so the hard mode day goes from about 96 to about 576 for the raid. No rate limit is
documented. If blablalink starts refusing, go back to hourly before trying anything else.

## Acceptance

- [x] Tests for the next tick: from :59 to :09, from :49 to :59, and across an hour and midnight.
- [x] Tests for whether a tick syncs: no live season; a live season in normal mode at 03:09 and at 03:19; the hard mode
      day with and without hard mode hits; the day after it at 03:09 and at 03:19.
- [x] A raid sync touches no sheet and no reference file.
- [x] `_check` still runs only at :59 and at startup, and `once=True` still does one check and returns.
- [x] A rejected cookie or transport error in a raid sync is one log line, and the loop goes on.
- [x] The token is in no log line.
- [x] `docs/state/cli-watch.md` describes the ticks.
- [x] `uv run pytest` passes from `cli/`.

## After it ships

The homeserver has to pull `develop` and restart `watch`. In the next season, check `data/watch.log` on the hard mode day
for a push about every 10 minutes and no refusals.
