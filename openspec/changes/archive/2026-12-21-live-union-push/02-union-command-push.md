# `/union` pushes to Edelweiss after its live fetch

Status: done

Spec: `docs/plans/2026-12-21-live-union-push.md`.

## What to build

In `telegram.start_poller`, the `union()` callback calls `edelweiss.push` right after its
`fetch_union(..., live_only=True)`, when `edelweiss.load_config(store)` returns a config. It uses its own
`httpx.Client()`, so no cookies go to Edelweiss. Its log line goes to the Telegram reply.

## Acceptance

- [x] `/union` with Edelweiss configured fetches, pushes, sends the digest, and sends the push line
      (for example `edelweiss: pushed union/47.json` or the error).
- [x] Without config, `/union` behaves exactly as before.
- [x] A failed push never stops the digest from being sent.
- [x] No live season: the reply stays `no union raid running right now`; the push still runs, so
      reference-file changes go out.
- [x] The token is not in any reply or log line.
- [x] Test with `httpx.MockTransport` for the push and a stub bot.
