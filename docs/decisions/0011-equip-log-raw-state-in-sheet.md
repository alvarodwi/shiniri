# 0011 Equipped gear: a raw append-only log, the state is a sheet formula

## Context
The owner wants to see what gear every NIKKE wears, track how it moves, and compare it with the `Gear`
haul. The sheet is append-only (`../../CLAUDE.md`), so history can only be a log. A T10 piece has no
manufacturer of its own (`*_equip_corporation_type` is `0`): it is an evolved T9, so its manufacturer
is the wearer's. A T9 piece can be any manufacturer's, or not manufacturer gear at all. The CDN
`ItemEquipTable` has no manufacturer field; its `tid` only encodes slot, class and tier.

## Decision
- `watch` appends raw numbers to `EquipLog` (gacha sheet): per slot, `tier` and `corp`. A row is
  written when a NIKKE's set differs from its last logged row, like `RosterLog`.
- The current state is each NIKKE's last `EquipLog` row. `EquipState` is a sheet formula that resolves
  every piece to `<manufacturer>-<class>-<slot>` (T10: the wearer's manufacturer and class from
  `NikkeDatabase`; T9: `corp` through a lookup, wearer's class) and compares it with the `Gear` haul.
- The `Gear` haul lives in the journal sheet, so `EquipCompare` reads it, minus the `Furnace` sacrifices, with `IMPORTRANGE`. The owner
  allows that access once, by hand, on the real sheet.
- The UI only reads `EquipCompare`, as a `TabSpec`. Nothing in code resolves manufacturers.

## Rejected
- Resolving `<manufacturer>-<class>-<slot>` in the CLI: a wrong mapping would be baked into
  append-only rows. The `corp` numbers are assumed to match `CORPS` in `profile.py`
  (1 elysion, 2 missilis, 3 tetra, 4 pilgrim, 7 abnormal) and are unconfirmed until a real T9 row is
  logged; raw rows let a wrong lookup be fixed in the sheet.
- Logging `tid`: class and slot are already known from the wearer and the column.
- Computing the state in TypeScript: same reason as `0005-gacha-tabs-formulas-on-sheet.md`.
- Putting `EquipLog` in the journal sheet: the CLI's roster tabs and `NikkeDatabase` are in the gacha
  sheet, and one `IMPORTRANGE` there is cheaper than several here.
