# 0026 Anomaly screenshots are read in the browser by template matching

## Context

The Anomaly form can fill module counts from a pasted or uploaded Total Reward screenshot. The
worker is the only server code and serves just static assets and `/api/token` (0009), so a vision
model would need a new route, an API key secret, a per-image cost, and screenshots sent to a third
party.

## Decision

- The page reads the screenshot itself: canvas pixels compared against fixed templates (the credit
  box, the module icon and the counts x1 to x3) cut from real screenshots by
  `ui/scripts/cut-anomaly-templates.ts`. No new dependency, no server route.
- A round's BONUS runs credit box, module, then on a double reward day a second box and module
  (the Reward+ pair). The second box marks the Reward+ half, so the badge itself is not read.
- It reads module counts and double day only. Gear class and manufacturer are icons too
  varied to match reliably, so they stay hand-picked.
- The screenshot is scaled to 1080 pixels tall and read from the horizontal centre, because the
  game keeps its column centred and widens only the sides on wider screens.
- No checksum against the total row: totals run to 15 and the samples hold too few of its digits.
  Instead every match needs a clear margin over the runner-up, or nothing is filled.

## Amendment: Resource Cases (2026-12-20)

The Outpost page reads Resource Case counts off the Inventory grid the same way: canvas pixels,
templates cut from real shots, no dependency, no server. Two things differ:

- Inventory shots come from PC and phone with different column counts, and get cropped, so scale
  and origin come from the grid itself (the rarity bar under each slot), not from the height.
- Counts run to four digits, so they are read glyph by glyph (0-9 and x) with a beam search, not as
  whole templates. Every glyph must lead its runner-up, or nothing is filled.
  The source shots are committed (`ui/scripts/case-shots/`) so the templates can always be recut.

## Consequences

A game UI redesign breaks the reader until the templates are cut again. The game's interception
UI has been stable, which is why this trade was taken.

## Rejected

- A vision LLM behind a new worker route: reads gear too, but costs per image, needs a secret and
  reverses 0009's "token only" worker.
- tesseract.js: several MB of WASM to read single digits from one fixed font.
