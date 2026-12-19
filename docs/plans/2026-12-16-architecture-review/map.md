# Architecture review, 2026-12-16: open findings

A review of the hot spots in `ui/` found seven deepening opportunities. #1 (one way to walk rows) and
#2 (one way to read a tab) shipped as the tab reader (`docs/plans/archive/2026-12-16-tab-reader.md`,
ADR 0025). Ticket 01 (Report ranks by parsing answer text) shipped as answer quantities
(`docs/plans/archive/2026-12-19-report-quantity.md`, amendments to ADRs 0013 and 0017). Ticket 02
(untested projection logic in `LevelUpSim.vue`) shipped as the level-up sim module
(`docs/plans/archive/2026-12-19-level-up-sim-module.md`). Ticket 03 (Solo Raid parsed twice) shipped
as one parser per cell (`docs/plans/archive/2026-12-19-solo-raid-parsers.md`). Ticket 04 (four stores repeat one loading
lifecycle) is won't fix: each store differs in what a shared composable would hide
(`docs/plans/archive/2026-12-16-architecture-review/04-computed-read-stores.md`). The rest are tickets
here, in suggested order. Each is `needs-triage`: grill it (design questions, then a
spec) before any code.

| Ticket | Finding | Strength |
| --- | --- | --- |
| `05-one-route-table.md` | Every page edits three route lists | Speculative |

Settled facts, so no one re-derives them:

- Caching is not a finding. Read-only pages already share the IndexedDB read cache through
  `cachedSheetsApi` (ADR 0018); live `sheetsApi` is for reads that decide a write.
- Reads go through `readTabs` by header name, unformatted (`docs/state/sheet-writer.md`, ADR 0025).
  Only Outpost's Metadata `readBlock` reads directly.
- The vocabulary is `/codebase-design`'s: module, interface, depth, seam, adapter, leverage, locality.
