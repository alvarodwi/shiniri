# Four stores repeat one loading lifecycle

Status: needs-triage

## Files

- `ui/src/stores/recapStore.ts` (28 lines), `gachaRecapStore.ts` (48), `gachaHeatmapStore.ts` (45),
  `reportStore.ts` (84).
- `ui/src/pages/Modes.vue`: the same pattern inline (`readModes`, line 24).

## Friction

Each one holds `loading | ready | error`, wraps a `useStatsStore().load` in try/catch, runs a pure
compute, and turns the error into a string the same way. Deletion test: deleting any one store just
moves its 20 lines, so the repeated pattern is the module, not any single store. Modes goes through
`readTabs` with `cachedSheetsApi` but not the stats store's in-memory copy.

## Direction

A `useComputedRead(reads, compute)` composable (with optional reads, like `gachaRecapStore`'s
`allSettled` for art) that each store wraps in a few lines; Modes uses it too.

## Benefit

Small: a tidy-up more than a bug fix. Worth doing only alongside other work in these stores.

## Open questions

- `reportStore` runs one group at a time for rate limits; does it fit the composable or stay apart?
