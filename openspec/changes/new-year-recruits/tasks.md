# Tasks

Work on `feat/new-year-recruits`, cut from `develop`. Paths are under `ui/src/`.

## 1. Bonus Recruit

- [ ] 1.1 Add `Bonus Recruit` to `EXCHANGE_SOURCES` and its seven names, by exact name, beside `LIBERATION_UNITS` in `types/exchange.ts`; fix the comment that calls it history only. Return them from `exchangePool`. Verify in `exchangeRows.test.ts` that the pool is exactly those seven (a plain `Mast` stays out) and that a row is written with the source verbatim.
- [ ] 1.2 Give it an icon in `ExchangePage.vue` (`SOURCE_ICON`): the existing `recruit_voucher`, since its points come from Ordinary Recruit. Verify in mock mode that the source shows its icon, its pool and no mileage preview.
- [ ] 1.3 Update the `ui-gacha` Notes (Pools by source). Verify the seven names match `NikkeDatabase` spelling.

## 2. Extra

- [ ] 2.1 Allow no names for `GUARANTEED` in `services/other/otherRows.ts`. Verify in `otherRows.test.ts`: the no-names case moves from rejected to a row with 0 and a blank `ssrDetails`; blank or 0 pulls are still rejected.
- [ ] 2.2 Add the suggestions as a small function of the entry date (December gives the next year) and show them in a `datalist` on Info for `GUARANTEED` only, as `SpendingPage.vue` does for package names. Verify with a unit test for January, December 31 and another type, and a page test that the options follow the type and date.
- [ ] 2.3 Add a 0-SSR `Guaranteed SSR` row to the "Bonus guests" test in `extraFacts.test.ts`. Verify it adds 0.
- [ ] 2.4 Update the `ui-gacha` Notes (Extra pulls): no hit needed for `Guaranteed SSR`, and where the suggestions come from.

## 3. Integration

- [ ] 3.1 Run `bun run format`, then `bun run check` from `ui/`. Verify both pass.
