# 02: Every page component ends in `Page`

Status: ready-for-agent
Blocked by: 01

Spec: `../2026-12-25-lint-format-sonar.md`

ESLint's `vue/multi-word-component-names` (ticket 03) rejects 24 names. Renames come first and on their
own, so git follows them as moves.

## What to build

- `git mv` every `.vue` file in `ui/src/pages/` to `<Name>Page.vue`, tabs included: `Anomaly.vue` to
  `AnomalyPage.vue`, `SoloRaid.vue` to `SoloRaidPage.vue`, `ModesSim.vue` to `ModesSimPage.vue`. That is
  32 files.
- The exception: `ModesStale.vue` is a notice the two Modes tabs embed, so it moves to
  `ui/src/components/modes/ModesStale.vue`.
- `Data.test.ts` and `Gear.test.ts` follow their pages.
- `ui/src/components/gear/Glyph.vue` becomes `GearGlyph.vue`.
- Update imports, the local names they bind and the template tags. Most are in `router/index.ts`,
  `Pulls.vue`, `Raid.vue`, `Recap.vue` and `Modes.vue`.
- Update comments and docs that name the files: `docs/state/ui-*.md`, `ui/CLAUDE.md` and others that a
  grep finds. Leave `docs/plans/archive/` alone.
- Say in `ui/CLAUDE.md` that components in `pages/` end in `Page`.

Routes, URLs, route names and store names don't change.

## Acceptance

- [ ] Every `.vue` file in `ui/src/pages/` ends in `Page.vue`.
- [ ] No old file name is left in `ui/src/`, `docs/state/`, `docs/decisions/` or any `CLAUDE.md`.
- [ ] `yarn check`, `yarn lint`, `yarn typecheck`, `yarn build` and `yarn test` pass from `ui/`.
- [ ] In mock mode, each route and each tab of Pulls, Raid, Recap and Modes opens with no console error.
