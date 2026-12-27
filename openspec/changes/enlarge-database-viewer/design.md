# Design

## Context

See proposal.md for the motivation. Both viewers already share `PrintViewer.vue` (the dialog) and `ViewerFooter.vue`. The flip card, its art placement (`artStyle`) and its fallbacks live inside `CostumesPage.vue`. `DatabasePage.vue` has its own `measure`, which repeats most of `utils/artBounds.ts`.

The dialog is `max-w-sm` with 1rem padding, so a card is at most 352px wide and 528px tall.

## Goals / Non-Goals

**Goals:**

- One flip card used by both pages, with Costumes unchanged.
- The footer tapes stay in place while stepping through Nikkes.

**Non-Goals:**

- The grid prints on either page.
- A wider dialog on desktop.
- New art sizes or files.

## Decisions

### A shared `FlipCard.vue`

It takes over from `CostumesPage.vue`: the two faces, the turn, `inert` on the hidden face, `artBounds` with the zoom calculation, and the fallback from full art to thumbnail to text. Pages pass the art, thumbnail, fallback text, front label, mat colour and a `flipped` model. They fill one slot for extras on the front and one for the back.

Alternative: copy the card into `DatabasePage.vue`. Rejected, since the zoom calculation and the fallbacks would then need every fix twice.

### Flip card over a zoom-only change

Alternative: keep the layout and only zoom the figure. Rejected, since the window stays 388px tall on a 390x844 phone and wide poses gain little.

### Card height

Costumes sizes its card from `100dvh - 7.5rem`. The Database also has the 6rem strip row and its gap above the card, so it reserves about 14rem. The reserve is a CSS custom property that defaults to the Costumes value. On a 390x844 phone the card stays limited by width, so it matches Costumes at 528px. On 375x667 it is about 440px, up from 256px.

### The strip row keeps its room

The thumbnails are hidden for a Nikke with no costumes, but the row keeps its height, as it does today. Collapsing it would move the card and the tapes on each step.

### Front of the Database card

- The mat is the element's note colour, and the back note uses the same pastel, as on Costumes.
- The icons run along the bottom edge. The "Details ↻" sticker moves to a top corner here, because both do not fit side by side.
- The front is one button, and its label replaces the text of its children. The label therefore names the attributes too, so a screen reader still gets them.

### Resetting to the front

Opening, stepping and picking a skin all set `flipped` to false. Someone who picks a skin wants to see it, and its name and price are one tap away.

## Risks / Trade-offs

- [Details need an extra tap] → Accepted by the owner. The attributes stay on the front.
- [Relative height is lost] → Accepted. It conflicts with filling the card.
- [Moving the card changes Costumes by accident] → Its tests must pass unedited, and both themes are compared before and after.
- [Scoped styles stop matching once they move, above all the `:global(:root.dark)` rule for the night glow] → Check the night theme on both pages.
- [A tilted card wider than the dialog adds a scrollbar] → Keep the small tilt and deep perspective Costumes uses, and check 375x667.
