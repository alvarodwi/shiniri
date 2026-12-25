# 02: Pulls

Status: ready-for-agent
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

- [ ] A save of each form, with every tab it writes, side effects included, and its `AuditLog` row.
- [ ] A save that fails: the message shows and what was entered stays.
- [ ] What each form requires before it can be saved.
- [ ] Switching forms keeps a draft and marks its tab. The last form is remembered.
- [ ] An old bookmark opens its form once and leaves the address clean.
- [ ] The previews of what a save spends and gives, and the remark after an overcore.
- [ ] 80% of lines across the files above.
- [ ] The tests were reviewed, and what the review found is covered.
- [ ] `yarn format`, then `yarn check`, pass.

## Comments
