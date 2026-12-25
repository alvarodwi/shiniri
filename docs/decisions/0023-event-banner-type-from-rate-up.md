# 0023: Event banner type comes from the rate-up's release month

## Context

The owner logged a Winter Limited session and forgot the banner type, which defaulted to Regular. The
type is implied by the rate-up's NikkeDatabase row. Checked against all 162 Event rows of the copy
sheet before building.

## Decision

- `bannerTypeOf` (`ui/src/services/event/eventPool.ts`) derives it: Abnormal, then limited by
  `releaseDate` month and `overspec` (the `SEASONS` table), then `overspec`, else Regular.
- The season comes from the unit's release month, not the entry date: the September 2025 rerun of
  Anis: Sparkling Summer is Summer Limited.
- "Pilgrim" is the `overspec` flag, not the PILGRIM manufacturer: Rapi: Red Hood, Mihara: Bonding
  Chain, Anis: Star and Neon: Vision Eye were logged Pilgrim Limited.
- The select stays as a hand override until the rate-up changes. No fallback when flags are missing.

## Rejected

- Season from the entry date: misses out-of-season reruns.
- Hiding Abnormal units until Collaboration Limited is picked: a collab day could not lock or fill.
- Guessing from the entry date for unflagged units: hides a NikkeDatabase gap instead of showing it.
