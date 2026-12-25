# 0015 Costumes stay out of the site's banners.json and open no content PR

## Context

The calendar's `skin_gacha` lists costume gacha reruns and also pass and login costumes. The game's
calendar never lists past banners, so only entries stored from now on are complete: a published file with
every type would be uneven next to the history already committed (gacha reruns only). The UI shows no costume
banner, and a costume's art comes from roledata, not from `banners.json`.

## Decision

- `banners` stores every costume (with its calendar `type`) in `data/banners.json` (gitignored). The roledata
  nudge (`stale_ids`) reads them, so a new costume refetches its NIKKE's roledata whatever its type.
- `publish_banners` publishes `nikke` entries only, and strips costumes from the committed file.
- The content PR opens for a new NIKKE banner only. Costume art rides the next such PR.
- The content PR runs from 20:00 WIB to the end of the game day, after the game's maintenance and the lag of
  blablalink's data.

## Consequences

A costume-only day opens no PR. A costume with no `CostumeDatabase` row can never block a content PR.

## Rejected

- Publish pass and login costumes next to the gacha ones: uneven history, and the UI ignores them.
- A costume freshness state in `state.json` with a `CostumeDatabase` row gate: a pass costume the sheet never
  gets a row for would block every new NIKKE PR.
