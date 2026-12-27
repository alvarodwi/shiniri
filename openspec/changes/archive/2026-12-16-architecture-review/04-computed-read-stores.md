# Four stores repeat one loading lifecycle

Status: wontfix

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

## Resolution (2026-12-19)

Won't fix. The shared part is about 8 lines (set loading, try, set ready, catch into error). Each
store differs in exactly what a composable would have to hide:

- `recapStore`: pure; the only clean fit.
- `gachaRecapStore`: one required read, then two optional `allSettled` reads and icon mapping.
- `gachaHeatmapStore`: reruns if `view` or `filter` changed mid-read, and has an `empty` state.
- `reportStore`: a per-group state map, a serial queue for rate limits, rerun on period change.
- `Modes.vue`: separate refs, not a union; a refresh keeps the old data shown while it rereads.

A `useComputedRead` would fit one caller and need options for the other four: a shallow module.

Also settled:

- The repeated `e instanceof Error ? e.message : String(e)` (10 copies) stays. An obvious one-liner
  costs nothing repeated. `costumeStore`'s `(e as Error).message` can be fixed when that store is
  touched for other work.
- Modes staying off the stats store's in-memory copy is intentional. Its Refresh drops the Mold and
  Profile tabs from the read cache; a memo would bring the stale copy back.
