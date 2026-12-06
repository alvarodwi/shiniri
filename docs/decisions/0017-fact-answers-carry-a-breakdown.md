# 0017 Every fact answer carries a breakdown; ties name the earliest and disclose the rest

## Context
A fact gave one line and no way to see which rows made it. Ties went silently to the earliest row
(`firstMax`), so a tied superlative looked like a clear winner.

## Decision
- `compute` returns `{ answer, breakdown: { tied, rows } }` for every fact, not only some. `answer`
  is the same string as before.
- Ties still go to the earliest item. `allMax` in `rules.ts` returns every top item; the superlative
  helpers are built on it and put the others in `tied`.
- "tied with N more" is rendered by the Facts card and the pins from `tied.length`, never baked into
  `answer`, so the Stats report (which reads `answer` only) is unchanged.

## Rejected
- Optional breakdowns, added over time: the card would explain some answers and not others.
- Naming every tied item in the answer, or switching ties to the latest: long answers, and every
  existing tie test changes meaning.
- Facts capping their own lists: 381 places to get it wrong; the card caps.
