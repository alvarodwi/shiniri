# Issue tracker: OpenSpec changes in `openspec/changes/`

Specs and tickets for this repo live as OpenSpec changes. Never use GitHub Issues.

## Conventions

- A spec is a change, `openspec/changes/<slug>/`: `proposal.md` (why and what), `specs/<module>/spec.md` (the
  requirements it adds, changes or removes), `design.md` when there are real choices, and `tasks.md`.
- Tickets are the numbered groups in `tasks.md` (`## 1. <title>`, with `- [ ] 1.1 <step>` under it). Tick a step when
  it is done.
- Triage state is a `Status:` line near the top of `proposal.md` (see `triage-labels.md`).
- Comments append to the bottom of `proposal.md` under a `## Comments` heading.
- `openspec list` shows the open changes, `openspec validate <slug>` checks one.
- A finished change is archived with the `openspec-archive-change` skill, which updates `openspec/specs/`.
- Never read `openspec/changes/archive/` unless asked for history.

## When a skill says "publish to the issue tracker"

Create the change with the `openspec-propose` skill.

## When a skill says "fetch the relevant ticket"

Read the change's `proposal.md` and `tasks.md`. The user will normally pass the change name or the ticket
number (`/implement 3` means group 3 of the current change's `tasks.md`).

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket, both inside the change's folder.

- **Map**: `openspec/changes/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `openspec/changes/<effort>/NN-<slug>.md`, numbered from `01`. A `Type:` line
  records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records
  `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it
  lists is `resolved`.
- **Frontier**: scan the effort folder for tickets that are open, unblocked and unclaimed; first by
  number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a
  context pointer (gist + link) to the map's Decisions-so-far.
