# Union Raid viewer

Agreed with the owner on 2026-11-29. Ports the CLI's union queries (`union_queries.py`: `recap`, `top`,
`member`, `boss`, `hits`) to the web app as a read-only viewer of every member's hits, by season.

## Goals

- See, for one finished season, who hit what and for how much damage, for every member, not only the owner.
- Reach it from the Journal as one **Raid** page that holds Solo and Union.

## Non-goals

- The live season. It never reaches the sheet (seasons are written once, after they lock). Possible next
  iteration: query it here too. The page says so in one line.
- Missed hits and never-hitters. The CLI derives them from union size (`SIZE_TRUST`, the roster); v1 shows hits
  made only, so a member with no hits is not listed.
- Any write, store or server-side copy. The sheet stays the only source (CLAUDE.md, Sheet contract).
- Replacing the Stats facts (`unionRaidFacts.ts`), which keep answering the owner's own questions.

## Design

**Navigation (`ui-navigation.md`).**
- New `ui/src/pages/Raid.vue` at `/journal/raid`: a `TapGroup` with Solo | Union, each in `<KeepAlive>`, like
  `Pulls.vue`. The existing `SoloRaid.vue` form moves into the Solo tab unchanged.
- Journal nav item "Solo Raid" becomes "Raid" (`router/nav.ts`). `/journal/solo-raid` redirects to
  `/journal/raid?view=solo` (`redirects.ts`, `redirects.test.ts`).
- The chosen view is remembered in `localStorage` `shiniri.raidView`, resolved inside the `try`. First visit
  opens on Union. Leaving Solo with unsaved input asks first, as Pulls does (`isDirty`, `discard()`).

**Union view.**
- Season picker (prev/next), default the newest season in `UnionSeason`. A Hard | Normal toggle, default Hard.
- Season header from `UnionSeason`: dates, mode and level reached, bosses down, HP left or damage dealt.
- A Members | Bosses switch picks the table; the mode toggle applies to both.
  - Members: ranked by damage in the mode, with hits made and best hit. Tapping a member expands their hits:
    day, level, boss, damage, final hit, squad.
  - Bosses: one row per boss, by level then step (Normal: by first hit). Columns: level, step, boss, weakness,
    total damage, hits, final-hitter. Tapping a row expands the hitters, biggest first, with squad.
- The owner's row is highlighted by nickname, using the `ME` constant from `unionRaidFacts.ts`
  (`shortcut: nickname match, switch to memberId if the in-game name ever changes`; it would touch the facts too).
- Squad shows as five NIKKE icons (`nikkeIcon`, as the NIKKE selector does), name as the label. `UnionRaid`
  stores names, so the viewer reads `NikkeDatabase` (`readNikkes`) and matches by name. A name with no match
  shows as plain text.

**Data.**
- One read each of `UnionRaid`, `UnionSeason` and `NikkeDatabase`, cached like Stats (`ui-stats.md`), then
  filtered by season in the client (decision 0008). Reuse the existing row parsing in `unionRaidFacts.ts`
  (`hits`, `raidSeasons`) instead of a second parser; lift it into a shared service module if it is not already
  exported.
- Mock mode (`MOCK_SHEETS`) needs `UnionRaid`, `UnionSeason` and `NikkeDatabase` fixtures with more than one
  member.

## Contract

No change: no write, header or tab change, so no manual sheet step and `cli/` is untouched. `UNION_RAID_TAB` and
`UNION_SEASON_TAB` stay read-only.

## Tests

- Pure functions (members table, bosses table, mode filter, season default) next to the service, in the style of
  `unionRaidFacts.test.ts`.
- `nav.test.ts`, `redirects.test.ts` for the rename and redirect; a `raidView` storage test like `pullForms.test.ts`.

## Docs on finish

`sync-state`: `ui-navigation.md` (Raid page, rename), a new or extended UI state doc for the viewer,
`ui-stats-facts.md` only if the parsing is shared. `GLOSSARY.md` already has **Member**.
