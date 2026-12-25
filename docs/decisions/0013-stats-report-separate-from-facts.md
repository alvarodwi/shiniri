# 0013 The stats report is its own module, not facts with pinned filters

## Context

The facts page (`/facts`, ADR 0008) shows one random or picked finding at a time. It is good for
trivia and poor for seeing a period as a whole. The stats page (`/stats`) is a report: a curated,
fixed list of lines for one report period, read like a year-end recap or a bill of materials.
Vocabulary is in `GLOSSARY.md` (Report, Line, Report period).

## Decision

- A **line** returns numbers (a quantity, and for breakdowns a share of the breakdown total), not
  one string. This relaxes "an answer is one finding" from ADR 0008 for the report only. Facts keep
  their string answers.
- Lines live in `ui/src/services/report/`, one file per group. They reuse the facts' row parsing and
  rules (`ranges.ts`, `rules.ts`, the per-tab readers), the loader and its in-memory cache. They do
  not copy that logic and do not call `Fact.compute`.
- One filter: the report period, `All time` or one year of game days, from 2022 to the current game
  year. The selection is not kept between visits. A single-figure line also computes its all-time
  value from the same cached columns, shown as a sub-line when a year is picked.
- The page is nine groups, each its own category-style block: Pulls, Spending, Roster (with
  Overcore), Anomaly, Special, Gear, Progress, Raids, Modes. The Pulls group feeds the hero strip.
- Loading is per group and lazy: a group reads its tabs only when it nears the viewport, and its
  loading, empty, error and Retry states are its own. Changing the period recomputes only loaded
  groups. A group never crosses the journal and gacha spreadsheets.
- Lines have no links to facts, and the report has no export or share.
- Data that starts late (`RosterLog`, `Profile`) gives empty lines for earlier periods: a dash
  for a figure with nothing to say, "Nothing logged" for a breakdown or a group with nothing.

## Rejected

- Report lines as facts with the range pinned to the year. The answer is a string, so there is no
  share, no total row and no all-time comparison.
- Rolling the report into the facts page as another mode. The two pages answer different
  questions, and the report has no card, no filters and no randomness.
- One read of every tab on page open. About 20 tabs against the per-minute read cap, with no
  retry on rate limits (ADR 0002).

## Revisit when

- A group's lines need data the facts' parsers do not expose, and copying starts. Move the parser
  to a shared module then.
- The facts engine moves to structured answers. The report and facts could then be one module.

## Amended 2026-12-19: lines read a fact's quantity

- The code drifted from "do not call `Fact.compute`": most lines do call it, through
  `services/report/engine.ts`. That stays. A line shows the answer's text and ranks, sums and
  shares by its **quantity** (`GLOSSARY.md`), which the fact sets next to the text. The engine no
  longer reads numbers out of answer text, and it throws when a line it does maths on has an
  answer but no quantity.
- One optional number is not the "facts engine moves to structured answers" this ADR's Revisit
  names. The report and the facts page still answer different questions and stay separate.
