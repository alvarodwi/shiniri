# Solo Raid: rank can wait, and the delta compares like with like

Status: ready-for-agent

Branch: `fix/solo-raid-rank-optional`, cut from `develop`, released on its own before S45. UI only.
No sheet contract change: column F (`rank`) may now be written blank, and nothing in the sheet reads
it (`docs/sheet-formulas.md` has no SoloRaid formula). No CLI change (the CLI never writes
SoloRaid), no manual sheet step.

## Problem Statement

A Solo Raid attempt and its final rank happen at different times: the rank is only known when the
season ends, days after the attempt is logged. The form refuses to save without a rank, so the owner
either waits (and forgets the attempt details) or guesses.

The contract already allows the fix: the owner may hand-edit logged rows (root `CLAUDE.md`, Sheet
contract). Only the app is append-only. So the row can be saved with a blank rank and the owner
types the rank into the sheet later.

Separately, the logged-season note compares damage against the season directly before. Bosses
rotate by weakness, so that compares, say, a Wind boss against an Iron one. The useful comparison
is the last season with the same weakness.

## Solution

- The rank field is optional. Empty writes a blank column F; any text must still pass `rankText`.
- A logged season with a blank rank shows "—" and an "Open the sheet" link, as Anomaly does.
- The damage delta on a logged season compares against the latest earlier season with the same
  weakness.

## User Stories

1. As the owner, I want to save a season without a rank, so that I can log the attempt the day I do it.
2. As the owner, I want a mistyped rank still refused, so that empty is the only way to defer it.
3. As the owner, I want the rank hint to tell me empty is fine until the season ends, so that I know the field is optional.
4. As the owner, I want a logged season with no rank to say so and link to the sheet, so that I can fill it in by hand.
5. As the owner, I want the damage delta measured against the last boss with the same weakness, so that the comparison means something.

## Implementation Decisions

**Optional rank** (`ui/src/services/soloRaid/soloRaidRows.ts`)

- `toRow`: an empty (trimmed) `e.rank` writes `''` in column F. A non-empty rank that `rankText`
  rejects still returns `null`. Everything else is unchanged.
- No extra toggle or "pending" control. The `%` / `#` underline stays.
- `SoloRaid.vue`: the rank hints in `MODES` say empty is fine, e.g. `e.g. 3.50, or empty until
  the season ends` and `1-${SOLO_RAID_MAX_PLACE}, or empty until the season ends`. Keep the wording
  short enough for the input placeholder on a phone; trim if it overflows.
- The save button's "Fill in the rest of the form" reason is unchanged.

**Blank rank on a logged season** (`SoloRaid.vue`, record note)

- `record.rank === ''` shows `—` as the Rank stat's value.
- Below it, an "Open the sheet" link copied from `Anomaly.vue`: `href` is
  `https://docs.google.com/spreadsheets/d/${SOLO_RAID_TAB.spreadsheetId}/edit`, `target="_blank"`,
  `rel="noopener"`, same classes, hidden on phones (`hidden … sm:inline`). Spreadsheet-level, no tab
  `gid`.

**Same-weakness delta** (`SoloRaid.vue`, `delta`)

- Compare against the latest record before the shown one (by season) whose `weakness` equals the
  shown record's.
- The label names that season: `+1,200,000 on season 40` (the matched season, not `season - 1`).
  `delta` returns the matched season alongside the difference.
- No delta when the shown record's weakness is blank, when no earlier season has that weakness, or
  when either damage is missing or zero.
- Only this note changes. The Facts damage comparisons (by half-year / year) stay as they are.

## Testing Decisions

- `soloRaidRows.test.ts`, `toRow`: empty and whitespace-only rank writes `''` in column F; an
  invalid non-empty rank still returns `null`; valid ranks unchanged.
- Pull the same-weakness lookup into a small pure function in `soloRaidRows.ts` (records + season →
  `{ diff, against } | null`) and test it there: skips other weaknesses, picks the latest match,
  null with no match, blank weakness, or missing damage.
- The Facts already skip blank ranks (`ranked()` in `soloRaidFacts.ts`); no change, but confirm the
  existing tests still pass.

## Out of Scope

- The app filling the rank in later (it never edits rows).
- A deep link to the SoloRaid tab (`gid`).
- Any change to Facts, the Rush view (`2026-12-12-raid-rush.md`) or the CLI.

## Further Notes

- Docs to sync afterwards: `docs/state/ui-journal.md` (Solo Raid form and record note).
