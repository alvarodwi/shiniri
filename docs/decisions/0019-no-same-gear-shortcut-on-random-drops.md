# 0019 No "same gear as the previous one" shortcut where drops are random

## Context

The Anomaly run cards and the Gear page (Arms, Arms Furnace) once offered a tape button that copied
the previous run's or card's gear. A critique can read it as a missing efficiency, or as a missing
"same as" on a form that lacks it.

## Decision

- The Gear page's "Same as #n" (`copyCard`) shows only for the Selection Box source. A box offers a
  small fixed set, so back-to-back repeats are common.
- Anomaly runs and Gear Arms and Arms Furnace cards have no such shortcut. Their drops are random
  (about 15 options on Anomaly, about 60 on Arms and Furnace), so a repeat is rare and the button
  would sit unused on every card.
- Anomaly still carries boss and stage forward to later runs, since those do repeat through a day.

## Consequences

Picking a repeated piece on Anomaly, Arms or Furnace takes the normal two taps. `copyCard` stays in
`gearStore` for the box.

## Rejected

Keeping the button everywhere for consistency: it adds a tap target and visual noise to the most
repeated rows for a rare case.

Design critiques (`/impeccable critique`) should not flag the missing shortcut on these forms.
