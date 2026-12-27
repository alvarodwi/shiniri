# Event form: banner type follows the rate-up

Status: ready-for-agent

Branch: `feat/event-banner-type`, cut from `develop`. UI only. No sheet contract change: the Event
tab, its headers and the `rateUpType` strings stay as they are. No CLI change, no manual sheet step.

## Problem Statement

On Gacha › Pulls › Event, the banner type select sits above the rate-up picker and defaults to
Regular. Logging a first Winter Limited session, the owner picked the limited rate-up and never went
back up to change the type, so the row would have gone in as Regular. The type is almost always
implied by the rate-up Nikke, and NikkeDatabase already holds what is needed to tell it.

There is a second trap: the rate-up picker hides Abnormal Nikkes unless the type is already
Collaboration Limited. On a collab day the live collab unit is filtered out, the picker does not
lock to banners.json and nothing auto-fills, so the owner has to set the type first to even see the
unit. That is backwards.

## Solution

The banner type is derived from the rate-up Nikke whenever the rate-up changes, whether picked by
hand or auto-filled from banners.json by the date. The select stays editable as an escape hatch,
and moves below the rate-up picker so the form reads cause, then effect. Abnormal units are always
offered as rate-ups.

Rules, first match wins, from the rate-up's NikkeDatabase row:

1. Abnormal manufacturer: Collaboration Limited.
2. Limited and overspec, released in June to August: Summer Pilgrim Limited.
3. Limited, not overspec, released in June to August: Summer Limited.
4. Limited, not overspec, released in December: Winter Limited.
5. Overspec: Pilgrim Limited.
6. Anything else, including no rate-up: Regular.

Validated against all 162 Event rows of the copy sheet: every row matches. Two choices make that
true. The season comes from the Nikke's `releaseDate` month, not the entry date (the September 2025
Anis: Sparkling Summer rerun is Summer Limited). "Pilgrim" means the `overspec` flag, not the
PILGRIM manufacturer (Rapi: Red Hood, Mihara: Bonding Chain, Anis: Star and Neon: Vision Eye were
all logged Pilgrim Limited).

## User Stories

1. As the owner, I want the banner type set from the rate-up I pick, so that I cannot forget it.
2. As the owner, I want the type set when the date auto-fills the rate-up from banners.json, so that a session on a live banner needs no type choice at all.
3. As the owner, I want an Abnormal rate-up to set Collaboration Limited, so that collab sessions are typed correctly.
4. As the owner, I want a December limited unit to set Winter Limited, so that winter banners are typed correctly.
5. As the owner, I want a June to August limited unit to set Summer Limited, so that summer banners are typed correctly.
6. As the owner, I want a June to August limited overspec unit to set Summer Pilgrim Limited, so that summer pilgrim banners are typed correctly.
7. As the owner, I want any overspec unit outside those to set Pilgrim Limited, including non-PILGRIM overspec units and reruns of old pilgrims, so that pilgrim banners are typed correctly.
8. As the owner, I want a rerun of a seasonal unit outside its season to keep its season's type, so that a September summer rerun is still Summer Limited.
9. As the owner, I want every other rate-up to set Regular, so that ordinary banners need no input.
10. As the owner, I want clearing the rate-up to reset the type to Regular, so that the form never keeps a type with nothing behind it.
11. As the owner, I want to still change the type by hand, so that a banner the rules do not know (say a first winter pilgrim) can be logged right.
12. As the owner, I want a type I set by hand to stay until the rate-up changes, so that my correction is not undone behind my back.
13. As the owner, I want the type select below the rate-up picker, so that the form reads in the order the type is decided.
14. As the owner, I want Abnormal units always offered in the rate-up picker, so that a collab day locks and auto-fills like any other.
15. As the owner, I want a type the form set for me not to count as unsaved input, so that leaving an untouched form does not ask me to discard it.
16. As the owner, I want the SSR pulled list pruned whenever the type changes, by hand or derived, so that a pick the banner cannot give never reaches the sheet.
17. As the owner, I want a newly released limited unit treated strictly by its NikkeDatabase flags, so that a missing flag shows as a wrong type I can see, not a guess that hides the gap.

## Implementation Decisions

- The event pool module gains a pure function from a Nikke (or none) to a banner type. It reuses the
  existing season table that `canDrop` uses (months plus overspec per seasonal type), so the months
  live in one place.
- The event store:
  - drops the Abnormal-only-for-collab filter from the rate-up eligible pool;
  - drops the code that clears an Abnormal rate-up when the type leaves Collaboration Limited;
  - sets the type from the rate-up after a hand pick and after an auto-fill that changes the
    rate-up, then prunes the SSR pulled list;
  - tracks the derived type the same way it tracks the auto-filled rate-up, so the unsaved check
    compares against it and a derived type is not dirty.
- A hand type change keeps today's behaviour (set it, auto-fill, prune) minus the Abnormal clearing.
  An auto-fill that does not change the rate-up leaves the type alone, so a hand type survives a
  date edit within the same banner.
- The page moves the type select from the Date note into the rate-up note, under the picker.
- The type strings stay exactly the six already in the banner type list.

## Testing Decisions

- Test external behaviour only: the derivation's output for a Nikke, and the store's entry after
  user actions (pick, date change, type change, clear), never internals.
- Pool module: a table test of the derivation covering each rule, the rule order (Abnormal released
  in summer is still Collaboration Limited), a non-PILGRIM overspec, an out-of-season rerun and no
  rate-up. Prior art: the existing `canDrop` tests.
- Store: pick sets the type, auto-fill sets the type, a hand type sticks until the rate-up changes,
  clearing resets to Regular, a derived type is not dirty, an Abnormal live banner locks and fills
  with the type at Regular. The existing tests that assert the old Abnormal gating are replaced.
  Prior art: the existing event store tests with their fixture Nikkes and banners.

## Out of Scope

- Any banner type not in the current list (a winter pilgrim): the hand override covers it.
- Guessing a type from the entry date when the NikkeDatabase flags are missing.
- Hinting in the UI that the type was set automatically.
- Other pull forms, the CLI and the sheet.

## Further Notes

The derivation is only as good as NikkeDatabase. New limited units must have `limited`,
`overspec` and `releaseDate` filled before they are pulled; the owner confirmed the real sheet
already has this December's units flagged.
