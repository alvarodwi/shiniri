# 0011 Equipped gear: a raw append-only log, the state is a sheet formula

## Context

The owner wants to see what gear every NIKKE wears, track how it moves, and compare it with the `Gear`
haul. The sheet is append-only (`../../CLAUDE.md`), so history can only be a log. A T10 piece has no
manufacturer of its own (`*_equip_corporation_type` is `0`): it is an evolved T9, so its manufacturer
is the wearer's. A T9 piece can be any manufacturer's, or not manufacturer gear at all. The CDN
`ItemEquipTable` has no manufacturer field; its `tid` only encodes slot, class and tier.

## Decision

- `watch` appends raw numbers to `EquipLog` (journal sheet, next to `Gear`): per slot, `tier` and `corp`. A row is
  written when a NIKKE's set differs from its last logged row, like `RosterLog`.
- The current state is each NIKKE's last `EquipLog` row. `EquipState` is a sheet formula that resolves
  every piece to `<manufacturer>-<class>-<slot>` (T10: the wearer's manufacturer and class from
  `NikkeDatabase`; T9: `corp` through a lookup, wearer's class) and compares it with the `Gear` haul.
- `EquipLog`, `EquipState` and `EquipCompare` are all journal-sheet tabs, because `Gear` and `Furnace`
  (the haul) and the Gear page live there, so `EquipCompare` reads them directly. `EquipState` needs
  the wearer's manufacturer and class, which are only in `NikkeDatabase` (gacha sheet), so it reads
  a mirror tab, `NikkeDatabase` in the journal sheet (one `IMPORTRANGE` in `A1`; nothing writes it). The
  owner allows that access once, by hand, on the real sheet. The CLI
  writes the journal sheet and reads names from `NikkeDatabase` in the gacha sheet.
- The UI only reads `EquipCompare`, as a `TabSpec`. Nothing in code resolves manufacturers.

## Rejected

- Resolving `<manufacturer>-<class>-<slot>` in the CLI: a wrong mapping would be baked into
  append-only rows. The `corp` numbers are assumed to match `CORPS` in `watch/profile.py`
  (1 elysion, 2 missilis, 3 tetra, 4 pilgrim, 7 abnormal) and are unconfirmed until a real T9 row is
  logged; raw rows let a wrong lookup be fixed in the sheet.
- Logging `tid`: class and slot are already known from the wearer and the column.
- Computing the state in TypeScript: same reason as `0005-gacha-tabs-formulas-on-sheet.md`.
- Putting `EquipLog` in the gacha sheet next to `RosterLog` and `NikkeDatabase`: the first draft did.
  It would need `IMPORTRANGE` for both `Gear` and `Furnace` (two imports instead of one) and splits
  the equip feature across two spreadsheets.
- A real duplicate of `NikkeDatabase` written by the CLI to both sheets: the owner hand-edits one copy
  (collab names, `limited`, `overspec`), and the CLI never edits rows, so the copies would drift.
