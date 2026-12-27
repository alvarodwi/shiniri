# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A single owner, the developer, logging NIKKE (gacha game) farming progress, mostly on a phone and sometimes on desktop. No other users today.

## Product Purpose

shiniri turns NIKKE progress into rows in one Google Sheet. The web app (`ui/`) is the input surface: fast forms for pulls, anomaly runs, gear, molds, levels, spending, social, solo raid and more. The Python CLI (`cli/`) covers the same sheet from a homeserver. Success is fast, correct entry with the sheet staying the source of truth.

## Positioning

A personal, backend-less logger: browser OAuth writes straight to the owner's own sheet through an append-only, audit-logged writer. No hosted copy of the data exists.

## Operating Context

- Vue 3 SPA, hash routing, no backend, deployed by Cloudflare from `main`.
- Writes go to Google Sheets via browser OAuth. In dev, `bun run dev:mock` runs against a fake in-memory sheet.
- Used between or during game sessions, usually one-handed on a phone.

## Capabilities and Constraints

- The Google Sheet is the only source of truth. No local cache of log data (no localStorage or IndexedDB rows).
- Append-only writes through `writeTabsAtEnd`; sheet strings (tab names, headers) must match the sheet verbatim.
- Phone-first, uncluttered pages, every input labeled, sheet links hidden on small screens, no long lists of logged items.
- Stack: Vue 3, Vite, UnoCSS, Pinia, Phosphor icons.

## Brand Commitments

- The mascot Yan (`ui/public/img/yan-*.webp`) is part of the app's identity.
- Yan appears in two places only: the toolbar avatar and the sign-in screen. Inner pages, Facts included, go without her.
- Serif type throughout, body included: the owner reads on a phone and prefers serif.
- NIKKE item, boss and costume art is used as data imagery.

## Evidence on Hand

- Yan mascot images, item/boss/icon art under `ui/public/img/`.
- Existing pages and specs in `openspec/specs/`; the visual system is in `DESIGN.md`.

## Product Principles

- The sheet is truth; the UI never becomes a second store.
- Entry speed on a phone beats feature breadth.
- Never risk existing logged data: append-only, check before write.
- Keep pages sparse; browsing history belongs to a future dashboard.

## Owner Preferences (weigh in critique)

- One expert user, the owner. Do not recommend first-timer help: explanatory hints, option lists
  spelled out beside icons, "what this means" lines, counters like "2 of 5 ready", or labels that
  repeat what the screen already shows. If a finding only helps someone who has never used the app,
  drop it. Prefer deleting copy to adding it.
- Keep hardening against bad input and edge cases (validation, locks, undo, error recovery): the owner values it.
- No abrupt automatic movement. After a card or run is completed the page may fold or advance, but
  without a long or top-aligned scroll: pause so the last pick is seen, then ease, and scroll only
  when the target is off screen. Flag any instant jump or forced scroll as a defect.

## Accessibility & Inclusion

- One-handed phone use: thumb-reachable controls, fast entry.
- Dark mode supported.
- Respect `prefers-reduced-motion`.

## Settled Decisions (do not flag in critique)

- No "same gear as the previous one" shortcut on Anomaly runs or on Gear Arms and Arms Furnace cards: drops are random (about 15 and 60 options), so repeats are rare. The shortcut exists only for the Selection Box source. See `docs/decisions/0019-no-same-gear-shortcut-on-random-drops.md`.
- The save receipt shows the written sheet range on desktop only (`sm` and up). See `docs/decisions/0020-receipt-sheet-range-desktop-only.md`.
- Anomaly page: the locked day lists one card per logged row (never merged), Double day stays a toggle,
  finished run cards do not fold (only the gear line does), and unfinished runs carry no "Needs gear"
  label. See `docs/decisions/0022-anomaly-page-settled-details.md`.
