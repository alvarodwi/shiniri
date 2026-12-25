# 0021 The save hint sits above a full-width Save button

## Context

Gear and Anomaly each built their own "jump to what's missing" link around `SaveButton`. Gear put it
beside a 160px button, Anomaly stacked it above with no gap, in a different link style. A critique
can read the stacked bar as tall, or the full-width button as oversized, and propose a side-by-side
layout again.

## Decision

- `SaveButton` owns the hint (`hint` prop, `hint` event): a centered dotted link above the button,
  hidden while an error shows. Gear and Anomaly pass it their text and jump handler.
- The button is always full width, the same size on every form page. The hint never shrinks it or
  moves it sideways.
- The `savebar` shortcut is a flex column with `gap-2`, so the hint, Undo and the button space the same way.
- The hint row is one text line tall; its 44px tap target is an invisible `::after` that reaches into the
  `gap-2` above and below, so it costs no extra height.
- A taller bar on a phone is accepted. Consistency across the nine other forms beats one line of height.

## Rejected

- Hint beside a 160px button (the old Gear layout): the button changes width and position as the hint
  comes and goes, and "Save 12 items" gets tight.
- Each page keeping its own hint markup: the two drifted within a day.
