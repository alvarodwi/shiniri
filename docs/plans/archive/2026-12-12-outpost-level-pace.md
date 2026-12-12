# Outpost: Level moves in, and the level-up sim reads the pace

Status: ready-for-agent

Branch: `feat/outpost-level-pace`, cut from `develop`. UI only. No sheet contract change: the Level
form writes exactly as it does now, and the pace only reads what is already logged. No CLI change,
no manual sheet step.

## Problem Statement

The Level-up sim answers one question: can my stock pay for the goal? It says nothing about time.
The owner levels in jumps of five and hoards resources between jumps (stock reaches 818 while the
synchro level sits at 816), and nothing on the page shows that the hoard leaves them behind the
pace their own history sets. The pace exists already (`levellog-pace` fact, the Level chart's
"≈ X a day"), but in other places and, on the chart, in the inverse unit.

The Level form also lives on its own Journal page, though it is used right after reading the two
Outpost tabs, to log the level-up they led to.

## Solution

Outpost gets three tabs, **Resource gen · Level-up sim · Level**, opening on Resource gen. The Level
page becomes the third tab unchanged, and its nav link goes away.

The Level-up sim reads the same goal through the **level-up pace** (days per synchro level, from the
logged milestones; see GLOSSARY.md): when you would reach the goal, what level a date brings, and
how far **behind schedule** you stand, with the part of it your stock already pays for.

## User Stories

1. As the owner, I want Level, Resource gen and Level-up sim under one Outpost page, so that reading the sims and logging the level-up they led to sit together.
2. As the owner, I want Outpost to open on Resource gen, so that the tab I read most is first.
3. As the owner, I want old `/journal/level` and `/level` links to land on the Level tab, so that bookmarks still work.
4. As the owner, I want the goal note to say when, at my pace, I would reach the goal, so that the resource verdict has a time beside it.
5. As the owner, I want to type a date and see what level my pace brings by then, so that I can plan around events.
6. As the owner, I want to see how far behind my pace I am today, counted from my last milestone, so that hoarding has a visible cost.
7. As the owner, I want to see how many of those missing levels my stock (in hand, + boxes or + funds, as toggled) already pays for, so that "behind" is backed by what I am sitting on.
8. As the owner, I want the pace figure and the window it came from shown, so that I know what the guess rests on.
9. As the owner, I want the Level chart's pace in days per level, so that it matches the Pace note.

## Implementation Decisions

**Navigation**

- `Outpost.vue` tabs become `gen | sim | level` (in that order), default `gen`, backed by a `?tab=`
  query so a redirect or bookmark can open one. Panels stay `v-show` mounted.
- The Level page's body becomes the Level tab (the page shell, running head and title go; Outpost
  has its own). `levelStore` loads with the Outpost page.
- `/journal/level` and `/level` redirect to `/journal/outpost?tab=level`. The Level link leaves
  `NAV.journal`. Update `redirects.test.ts` and `nav.test.ts`.

**Pace**

- Days per level over the last 90 game days, computed as `levelFacts.ts#daysPerLevel` does (the
  last milestone before the window counts as its start). Reuse it rather than port it: it works on
  `{ day, level }` milestones, which `levelStore.history` can feed. If the 90-day window yields no
  pace, use all time. The Pace note names the window used ("last 90 days" / "all time").
- Milestones come from `levelStore`, so saving a level on the Level tab updates the pace at once.
- Fewer than two milestones (no pace): the Pace note says "Log two level-ups to see a pace." and the
  goal note's date line is hidden.

**Projections** (start from today and the sim's synchro level: newest `Profile.synchroLevel`, or
what was typed over it in "Edit what you have")

- Goal date: today + (goal − synchro) × pace, rounded to a day. Shown in the goal note under the
  verdict: "At your pace, around 3 Jan (in ~12 days)." A goal more than 200 levels above the synchro
  level reads "Too far out to guess." instead.
- By-date: one date field in the Pace note, default today + 30, kept per device in `localStorage`
  (cleaned on read like the goal). Answer: "By 11 Jan, around level 818." (synchro + floor(days ÷
  pace)). Its max is the day the pace adds 200 levels; min is today.

**Behind schedule** (anchored on the newest dated Level milestone, read from the sheet; nothing
hardcoded)

- Expected today = anchor level + (today − anchor day) ÷ pace, floored.
- Behind = expected − synchro. "On pace you'd be about 819 by now; you're at 816, 3 behind."
- Backed by stock = the reach line's levels under the current Resources to use mode
  (`levelUps(...).levels`), capped at Behind: "Your stock already pays for 2 of them (818)."
- Expected ≤ synchro: "About N ahead of pace." (or "Right on pace." at 0), no stock line.

**Layout**

- Goal note gains the date line only.
- A new Pace note under the goal note (next `StickyNote` index): pace figure and window, the
  behind-schedule lines, then the by-date field and its answer.

**Chart**

- `LevelChart.vue` caption shows "≈ 2.5 days a level" (days ÷ levels over the plotted stretch)
  instead of levels a day.

## Testing Decisions

- Pace, goal date, by-date, expected-today and behind/backed figures are pure functions in
  `services/outpost/` (or a sibling `pace.ts`), tested with fixed milestones and a fixed today:
  90-day window vs all-time fallback, fewer than two milestones, the 200-level cap on both
  directions, ahead / on pace / behind, backed capped at behind.
- Redirect and nav tests updated for the moved Level route.
- The tabs and notes are checked by hand in mock mode (mock Level tab needs at least two dated
  milestones in the last 90 days; add them if missing).

## Out of Scope

- Tower clear probability (a later spec; it may reuse the Pace note pieces).
- Choosing the pace window on the page.
- Any stored plan or start date for "schedule".
- Account level: never simulated.

## Further Notes

- State docs to update at `/sync-state`: `ui-outpost.md` (three tabs, Pace note), `ui-navigation.md`
  (Level link gone, redirects), the Level section wherever it lives now.
- GLOSSARY.md already carries Synchro level, Level-up pace, Behind schedule and the widened
  Level-up simulation.
