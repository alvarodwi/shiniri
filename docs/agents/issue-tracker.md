# Issue tracker: Local Markdown in `docs/plans/`

Specs and tickets for this repo live as markdown files in `docs/plans/`. Never use GitHub Issues.
`/sync-state` moves finished ones into `docs/plans/archive/`.

## Conventions

- The spec is `docs/plans/YYYY-MM-DD-<slug>.md` (today's date).
- Implementation tickets are one file each at `docs/plans/YYYY-MM-DD-<slug>/NN-<slug>.md`, numbered
  from `01`, never a single combined tickets file.
- Triage state is a `Status:` line near the top of each ticket file (see `triage-labels.md`).
- Comments append to the bottom of the file under a `## Comments` heading.
- Never read `docs/plans/archive/` unless asked for history.

## When a skill says "publish to the issue tracker"

Write the spec or ticket file under `docs/plans/` as above.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the ticket number
(`/implement 03` means `NN = 03` in the current plan folder).

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `docs/plans/YYYY-MM-DD-<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `docs/plans/YYYY-MM-DD-<effort>/NN-<slug>.md`, numbered from `01`. A `Type:` line
  records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records
  `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it
  lists is `resolved`.
- **Frontier**: scan the effort folder for tickets that are open, unblocked and unclaimed; first by
  number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a
  context pointer (gist + link) to the map's Decisions-so-far.
