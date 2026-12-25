# 0016 Facts and the report share one Stats nav group

> Pins were removed later (per-browser, single user), so the Stats group is Facts and Report. `/stats/pinned` redirects to `/stats/random`. The text below is the original decision.

## Context

Facts and the Stats report were separate top-level groups, and pins sat above the Facts card. With
six pins the card fell below the fold on a phone, which defeated the page's point: a random fact at
a glance.

## Decision

- One Stats group with three sub-pages: Random (`/stats/random`, the card alone), Pinned
  (`/stats/pinned`) and Report (`/stats`, `/stats/:group`). The top nav has four groups.
- `/facts` redirects to `/stats/random`. `linkOf` in `ui/src/router/nav.ts` underlines Report on a
  section page.
- The report and Facts stay separate pages with separate engines (ADR 0013); only the nav is shared.

## Rejected

- Keeping pins on the Facts page as one horizontal scrolling strip: it still pushes the card down and
  hides most pins off screen.
- A Facts group under `/facts/*`: it would move every report URL for no gain.
