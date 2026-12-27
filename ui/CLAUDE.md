# shiniri ui

The web app: a personal input app for NIKKE farming logs. Vue 3 + Vite + UnoCSS + Pinia SPA with
hash routing. No server-side copy of data and no fullstack framework: the only server code is one
token-minting Worker (`src/worker.ts`, ADR 0009). The browser writes to Google Sheets directly with a
short-lived service account token from `GET /api/token`; Cloudflare Access gates the site.
Cloudflare deploys from `main`, with build settings in the Cloudflare dashboard (root
directory `ui`, build command `bun run build`) and `wrangler.jsonc` in the repo. Preview builds are off (Settings, Build, Branch control), so only `main` deploys.

The sheet contract and development flow are in `../CLAUDE.md`. Paths here are relative to `ui/`.

## Specifics

- The writer is `writeTabsAtEnd` in `src/services/sheets/tabWriter.ts`. It does one
  `values:batchUpdate` for all tabs of a save, so a save lands everywhere or nowhere. The
  `AuditLog` tab is configured in `SPREADSHEETS`. Growing a short grid is `SheetsApi.ensureRows`.
- The browser keeps the theme and a disposable IndexedDB read cache (`services/google/readCache.ts`,
  ADR 0018). Read-only pages take `cachedSheetsApi`; anything that decides a write takes `sheetsApi`.
- In development, `.env.local` points at a copy of the journal, never the real sheet.

## Structure

`src/` is grouped by type first, then by feature:

- `pages/`: every component here ends in `Page`, tabs included (`SoloRaidPage.vue`). A part that pages embed goes in
  `components/`.
- `components/<feature>/`: what one feature owns; other features may import it. The top level is only for components no
  single feature owns.
- `stores/`: Pinia stores, one file each, flat, plus `pullForm.ts`, the load and save the pull forms share.
- `services/<feature>/`: domain logic, the Sheets clients and mock mode. Outside tests, it never imports from
  `components/`, `pages/` or `stores/`.
- `utils/`: generic helpers and the `use*` functions no feature owns. It never imports from `components/` or `pages/`.
- `config/`: `TabSpec`s, limits and other constants. `types/`: types and option lists that several layers share.
- `testing/`: what component tests share: `openApp` and the finders in `app.ts`, the `fetch` fake in `server.ts`, the
  sheet in `sheet.ts`, what happy-dom lacks or gets wrong in `browser.ts`, image files and art in `images.ts`, a Nikke in `nikkes.ts`. The app never imports it.

ESLint enforces both import rules, and `@/` instead of `../`. Fix a finding in the code; don't disable or relax a rule.

## Adding a form

Add a `TabSpec` in `src/config/sheets.ts` (exact headers), pure row logic in
`src/services/<form>/`, a store in `src/stores/`, a page in `src/pages/`, components in
`src/components/<form>/`, and a route. A pull form
(a gacha tab) has no route of its own: add it to `PULL_FORMS` in `src/services/gacha/pullForms.ts` and to the `pages` and `stores` maps in
`src/pages/PullsPage.vue`, and give its store `isDirty` and `discard`, with `loadForm` and `saveForm` from `src/stores/pullForm.ts` for its load and save. The Level form is a tab on
Outpost (`components/level/LevelForm.vue`), with no page or route of its own. `services/google` and `services/sheets` should not need
changes.

## UI

UI is phone-first. Keep pages uncluttered (no long lists of logged items; that belongs to a future
dashboard), label every input, and hide sheet links on small screens.

## Bun

- Bun 1.5.0, pinned in `../mise.toml`, installs the packages and runs Vite, Vitest, ESLint, Oxfmt and vue-tsc
  (`[run] bun = true` in `bunfig.toml`). After bumping it, set `BUN_VERSION` in the Cloudflare dashboard to match.
- Node runs only Wrangler, in `dev:full`: Bun's `fetch()` ignores the undici `dispatcher` that Miniflare needs
  (<https://github.com/oven-sh/bun/issues/39247>), so `wrangler dev` on Bun answers every request with 503. The script
  gets its own Node through `mise x`, and that is where the Node version is pinned.
- Run the tests with `bun run test`. `bun test` starts Bun's own runner, which these tests are not written for.

## Checks

- `bun run format && bun run check && bun run build`, run from `ui/`.
  `bun run check` is everything: the Oxfmt check (docs outside `ui/` included), `bun run lint` (warnings fail), `bun run typecheck` (`vue-tsc -b`, the first half of `build`) and `bun run test`.
- Facts (`/stats/random`): see `openspec/specs/ui-stats/spec.md`, `openspec/specs/ui-stats-card/spec.md`, `openspec/specs/ui-stats-facts/spec.md` and ADR 0008. Stats report (`/stats`): `openspec/specs/ui-report/spec.md` and ADR 0013. Gacha Heatmap (`/stats/heatmap`): `openspec/specs/ui-gacha-heatmap/spec.md`.
- A pre-commit hook (`.githooks/pre-commit`) runs `bun run check` when a commit touches `ui/`, and the CLI's checks when it touches `cli/`. Enable it once per clone: `git config core.hooksPath .githooks`.
- Logic, stores and UI have Vitest tests next to the source (`*.test.ts`). A UI change needs a component test: mount the
  page with `openApp` and assert on what the user sees and does. The Access sign-in and the look of a page are still
  checked by hand, against a sheet copy.
- Pre-merge check for the owner: log a few runs against the sheet copy and confirm the rows land
  directly below the existing data, with nothing else changed.

## Release

1. Run the checks on `develop`.
2. Push `develop` first.
3. Fast-forward `main` to `develop`, bump `version` in `package.json` (minor for features), commit
   `chore: bump to version X.Y.Z` (semver: minor for features, patch for fixes and for patch-day content like images and `banners.json`),
   push `main`.
   Cloudflare deploys from `main`.
4. Fast-forward `develop` to `main` (`git merge --ff-only main`, since a plain merge makes a merge commit there) and push it, so both carry the bump.
5. Prune merged branches, local and remote.

## Reviewing the UI

- The mock server always lives on port 5199 (`--strictPort`; `dev:full` stays on 5173). First
  `curl -s -o /dev/null localhost:5199`. If it answers, the owner's mock server is already running,
  so use it and leave it running. Otherwise start `bun run dev:mock` yourself in the background. Then open
  `http://localhost:5199/#/journal/anomaly`. The app starts signed in on a fake
  in-memory sheet (`src/services/mock/`); nothing is sent to Google, and a banner says so.
- Saves land in the fake sheet, so follow-up screens update. Everything resets on reload.
- Use it to check how pages look and behave. Real sheet behaviour (formats, formulas, headers) is
  still the owner's manual check on the sheet copy. Known limits: formulas are stored as text, not
  computed, and sheet links open a dead page (the sheet ID is a placeholder).
- Mock mode exists only under `vite --mode mock` on the dev server (`__MOCK__` in
  `vite.config.ts`); builds never contain it. A new form adds its tab to
  `MOCK_SHEETS` in `src/services/mock/fixtures.ts`.
- Overcore scenarios (the mock AllPulls and RosterLog put Rapi and Noah at copy 11):
  1. `#/exchange` (opens Pulls on Exchange): source Gold Mileage, target Rapi, copies 1, Save. Expect the "Saved to ..." line
     plus a remark containing `Rapi C8`.
  2. `#/mold` (opens Pulls on Mold): Pilgrim Perfect Mold, Amount opened 1, pick Noah, Save session. Expect a remark containing
     `Noah C8` and ending `And she's overspec.`
  3. The mock AllPulls is static, so repeats show C8 again; reload to reset.
- Drive the page yourself; don't ask the owner to click through it or to supply a browser. Load the
  browser tools you have (`mcp__claude-in-chrome__*`, else `mcp__plugin_chrome-devtools-mcp_*`) via
  ToolSearch, open the mock URL in a new tab, click, fill, save and read the result. Ask only if
  neither tool set connects after a try.
- Test on both. Mock (`:5199`) for layout and flows, since its data is fixtures. Then `dev:full`
  (`:5173`, needs `.dev.vars`, see `.dev.vars.example`) for anything that depends on real data:
  the real sheet copy's rows, formats and headers. Without it you only see fixtures. If
  `curl -s -o /dev/null localhost:5173` fails, start `bun run dev:full` in the background (after one
  `bun run build`) and stop only what you started. It talks to the sheet COPY, so saves there are real
  writes: say what you saved.
- `dev:full` (`:5173`) shows a sign-in screen first, unlike mock (`:5199`), which starts signed in.
  Wrangler serves the token Worker locally from `.dev.vars`, so there's nothing for the owner to do:
  click the sign-in button yourself, then open any page, deep links included.
- Headless check without a browser tool:
  `google-chrome --headless=new --virtual-time-budget=5000 --dump-dom http://localhost:5199/#/journal/outpost`.
