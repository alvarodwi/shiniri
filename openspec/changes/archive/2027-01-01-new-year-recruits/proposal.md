# Proposal

## Why

The 2026-12-31 patch extends Bonus Recruit through 2027 with a larger pool, but the Exchange form doesn't offer it. Step Up Recruit (31 pulls, 6,600 gems, 4% SSR rate) can give no SSR at all, and the Extra form can't log that. Only the selector box after phase 4 is guaranteed.

## What Changes

- Exchange offers `Bonus Recruit` again, with its pool: Liter, Naga, Alice, Tia, Helm, Moran and Mast: Romantic Maid.
- A `Guaranteed SSR` entry on Extra can be saved with 0 SSR.
- For `Guaranteed SSR`, Info suggests `Step Up <year>` and `New Year SSR Selection Box <year>`. Picking one fills Info only.

Step Up and the selector box stay two separate `Guaranteed SSR` rows, as they are logged today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-gacha`: the Bonus Recruit source and pool, `Guaranteed SSR` with no hit, and the Info suggestions.

## Impact

- `ui/src/types/exchange.ts`, `services/exchange/`, `services/other/`, `ExchangePage.vue` and `OtherPage.vue`, with their tests.
- No manual step on the sheet: `Bonus Recruit` and `Guaranteed SSR` are already `source` values there, and no header changes.
- `cli/` is unaffected: it writes neither tab.
- The "Bonus guests" fact is unchanged. It still takes one guarantee off each `Guaranteed SSR` row, so a Step Up with 2 SSRs counts 1.
- The pool is a fixed list and needs an edit when the game changes it. The 14-exchange cap is not enforced.
