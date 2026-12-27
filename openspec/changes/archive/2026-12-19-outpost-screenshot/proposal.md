# Resource Case counts from an Inventory screenshot

Status: ready-for-human

Branch `feat/outpost-screenshot`, cut from `develop`. UI only: no sheet contract change, no CLI
change, no manual sheet step. Decision record: amend
`docs/decisions/0026-anomaly-screenshot-read-in-the-browser.md` (scope and scale rule below).
Term: **Resource Case** (`GLOSSARY.md`, Progress).

## What

On the Outpost page, Resource gen tab, a "Read a screenshot" link on the Boxes note opens the
screenshot dialog Anomaly uses (drop, paste while open, file pick). The source is the game's
Inventory, Consumable tab, ALL filter. A good read sets the box count of every Resource Case it
finds, then closes with a one-line note such as "Filled 15 cases; 3 not in the shot kept their
counts." A bad read fills nothing and keeps the dialog open with its reason.

Only the 18 Resource Cases are read: 24H, 12H, 8H, 4H, 2H, 1H of core dust, battle data and
credits. Challenger boxes, CG supply boxes and growth sets are not.

## Rules

- **Any device, any crop.** PC shots are landscape with many columns, phone shots are portrait with
  5; the user may crop. Scale and origin come from the grid itself (the first case frame and the
  slot pitch), never from the screenshot height. Icon to pitch ratio is the same on both (about
  0.8).
- **Identity per slot.** Each grid slot, in reading order, is matched against 18 case templates or
  skipped as unknown. The case colour gives the resource (red core dust, blue battle data, gold
  credits); the label on top ("24H" ... "1H") gives the hours and is the only thing telling 12H, 8H,
  2H and 1H apart. Every match needs a clear margin over the runner-up (as in 0026).
- **Order is a check, not a map.** A case you own none of is absent and later cases shift up, so
  position never decides identity. The matched cases must appear in this order, as one unbroken
  run of slots, or the read fails:
  24H cd, 24H bd, 24H c, 12H cd, 8H cd, 12H bd, 8H bd, 12H c, 8H c, 4H cd, 2H cd, 1H cd, 4H bd,
  2H bd, 1H bd, 4H c, 2H c, 1H c.
  Other items (the Challenger box before them, anything after) are skipped.
- **Counts.** "xN" at the slot's bottom right, read digit by digit against templates for 0-9 and
  "x", any length (4 digits seen, e.g. x1792). No separators appear. Any unclear digit fails the
  whole read.
- **Filling.** Only the cases seen are set (`counts[resource][hours]`). Cases not in the shot keep
  their count; to start fresh, Clear counts then read. Challenger and funds counts are untouched.
  Counts stay in `localStorage` as today; nothing goes to the sheet.

## Build

- Move `patch` and `similarity` out of `services/anomaly/readScreenshot.ts` into a shared module
  both readers import. `patch` needs a scale and origin parameter instead of its fixed
  height-to-1080 rule; the anomaly reader keeps its behaviour.
- `services/outpost/readCases.ts` (pure, RGBA in, `{ found: Partial<counts> } | reason` out) and
  generated `caseTemplates.ts`.
- `ui/scripts/cut-case-templates.ts` cuts the templates from the committed source shots.
- Generalise `components/anomaly/ScreenshotDialog.vue` to take a reader function (and a result
  message), so Anomaly and Outpost share it.
- Link on the Boxes note in `pages/Outpost.vue`; apply in the page, which owns `counts`.

## Source shots

Commit the four samples under `ui/scripts/case-shots/` so templates can always be recut (the
anomaly originals were lost), cropped in colour to their first slot rows (3.2 MB in all; grey
crops would lose the colour the reader needs):

- `Screenshot_20261127_183259.png`: PC 1920x1080, 4H cd absent, counts to x1675.
- `Screenshot_20261217_185326.png`: PC cropped to 1911x773, 12H cd and 12H c absent.
- `Screenshot_20261203-204647.png`: phone 1080x2400, all 18 cases.
- `Screenshot_20261219-223850.png`: phone 1080x2400, 13 cases; 12H cd, 8H cd, 12H c, 8H c and
  4H c absent.

Session copies: `/tmp/claude-1000/s/445410664020/scratchpad/outpost-shots/`.

## Tests

- `readCases.test.ts` reads all four shots and pins every expected case count, including absent
  cases staying absent.
- One doctored shot (a smudged count digit) must return a reason and fill nothing.
- One doctored order (two cases swapped) must fail.
- Anomaly tests still pass after the shared-module move.

## Docs (by `/sync-state` at the end)

- Amend ADR 0026: scope covers Anomaly and Resource Cases; the case reader takes its scale from
  the grid, not the height, so crops and phone portrait work.
- `docs/state/ui-outpost.md`: the reader, the link, the fill rule.

## Owner check before merge

- Read a fresh Inventory shot from the phone and from PC on the Outpost page, and compare every
  filled count with the game. The tests pin the four shots the templates were learned from.
- Paste from the clipboard on PC (file pick was driven in headless Chrome, with both a phone JPEG
  and a PC PNG).
- Anomaly's "Read a screenshot" still fills module counts (its dialog moved to
  `components/ScreenshotDialog.vue`).
