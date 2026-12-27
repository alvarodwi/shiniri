# Spec Delta

## MODIFIED Requirements

### Requirement: Viewer

The viewer SHALL show a Nikke's full art and skins on a card that turns to its details, and step through the filtered results.

#### Scenario: Costume read fails

- **WHEN** the costumes can't be read
- **THEN** only base skins show

#### Scenario: Unowned skin

- **WHEN** an unowned skin is picked and the card is turned
- **THEN** the note says `not owned` and its price

#### Scenario: Turn the card

- **WHEN** the owner taps the art
- **THEN** the card turns to the details note, which offers a way back to the art

#### Scenario: Pick a skin from the details

- **WHEN** the details are showing and the owner picks a skin
- **THEN** the card shows its front with that skin's art

#### Scenario: Next Nikke

- **WHEN** the owner swipes, presses an arrow key or taps a step button
- **THEN** the next filtered Nikke opens on its front with the base skin

## ADDED Requirements

### Requirement: Viewer art fills the card

The viewer SHALL scale the art to the drawn figure rather than its empty canvas, keeping the face in view.

#### Scenario: Wide empty margins

- **WHEN** the figure covers only part of its canvas
- **THEN** the art is enlarged and centred so the figure fills the card

#### Scenario: Art missing

- **WHEN** the full art file is missing
- **THEN** the thumbnail shows, or else the Nikke's name
