# 0027 The Database viewer fills its card with the figure

## Context

The Database viewer showed its art, attributes and details note on one screen, which left the art
388px tall on a 390x844 phone. It also stood every Nikke on one baseline at one scale, so a short
Nikke looked shorter than a tall one. Costumes shows its art 528px tall on a flip card, scaled to the figure.

## Decision

- Both viewers use `ui/src/components/FlipCard.vue`: the art on the front, the details on the back.
- The art is scaled to the drawn figure, so relative height is not shown.
- The attribute icons stay on the front. The skin strip stays above the card, and its row keeps its
  height for a Nikke with no costumes, so the card and the tapes don't move while stepping.

## Consequences

The release date, rarity and skin price are one tap away.

## Rejected

- Keeping the layout and only zooming the figure: the window stays 388px tall, and wide poses gain little.
- A copy of the card in the Database page: every fix to the placement or the fallbacks would be needed twice.
