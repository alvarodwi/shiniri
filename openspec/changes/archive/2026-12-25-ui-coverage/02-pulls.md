# 02: Pulls

Status: done
Blocked by: 01

Spec: `../2026-12-25-ui-coverage.md`

## What to build

Tests for the Pulls page and its six forms: Social, Event, Ordinary, Mold, Exchange and Extra.

## Decisions

- Each form gets one full flow through `PullsPage`: fill, save, and the rows that landed. The stores' tests cover the
  row logic.
- Test `NikkePicker` directly for its other branches. The sheet it opens, `NikkeSheet`, belongs to 06: here, only pick from it.
- The overcore remark is random in its wording. Assert on the part that isn't, such as `Rapi C8`.

## Files to cover

- `pages/`: `PullsPage`, `SocialPage`, `EventPage`, `OrdinaryPage`, `MoldsPage`, `ExchangePage`, `OtherPage`
- `components/`: `CurrencyIcon`, `CurrencyLabel`, `OvercoreRemark`, `PullSpend`, `RateUpPicker`, `SideEffectPreview`,
  `nikke/NikkePicker`
- `stores/bannersStore.ts`

## Acceptance

- [x] A save of each form, with every tab it writes, side effects included, and its `AuditLog` row.
- [x] A save that fails: the message shows and what was entered stays.
- [x] What each form requires before it can be saved.
- [x] Switching forms keeps a draft and marks its tab. The last form is remembered.
- [x] An old bookmark opens its form once and leaves the address clean.
- [x] The previews of what a save spends and gives, and the remark after an overcore.
- [x] 80% of lines across the files above.
- [x] The tests were reviewed, and what the review found is covered.
- [x] `yarn format`, then `yarn check`, pass.

## Comments

- 2026-12-25: Done. The listed files are at 100% of lines (241 of 241). The `.vue` files went from 61.82% to 68.37% (1,567 of
  2,292).
- **Helpers added:**
  - `sheet.ts`: `rows(spec, ...cells)` builds the rows of any tab by column name, or an empty tab. `nikkes(...)` builds
    NikkeDatabase, plain Elysion SSRs by default. `logged(api, spec)` reads back what a tab holds below its headers.
  - `app.ts` exports the `App` type.
- **`PullsPage.test.ts`** covers the page and all six forms. Its `seed()` gives every test the same few Nikkes, balances and
  roster, on purpose: the forms read them all. A tab passed to it replaces the usual one.
- **Traps:**
  - `logged` and the mock sheet leave out blank cells at the end of a row, as Google does.
  - The Nikke sheet is teleported to `body`, so find it from there and not from the app.
  - A picked portrait's name starts with its count: "1Rapi". A portrait without an icon starts with its letter: "RRapi".
  - The Pulls forms read the sheet directly, not through the read cache, so only `Date` needs faking.
  - The two shard balances start from the readings of 2026-12-02 in `moldRows.ts`. Editing those changes the numbers in the
    Mold tests.
- Replacing `<KeepAlive>` in `PullsPage.vue` breaks no test: the drafts are in the stores. What it does change, when the forms
  read the sheet, is in `bugs.md`.
- The review broke lines by hand to see what went unnoticed. All of those are caught now, except the one above.
- Two bugs added to `bugs.md`, both about when the pull forms read the sheet. None fixed here.
