# shiniri

NIKKE progress, logged into one Google Sheet by two parts:

- `ui/`: the web app. Vue SPA, signs in through a service account behind Cloudflare Access, deployed by
  Cloudflare. See `ui/CLAUDE.md`.
- `cli/`: the Python CLI. Its `watch` runs on the owner's homeserver with a service account. See
  `cli/CLAUDE.md`.

Both write to the same sheet under the same contract. Some logic is duplicated between them on
purpose (TypeScript vs Python), and that's expected.

## Specs

`openspec/specs/<module>/spec.md` says how each module behaves now: short requirements with scenarios, then
`## Notes` with the detail behind them (code paths, look, gotchas, known gaps). Find one by its folder name.
The less obvious ones:

- `sheet-writer`: both writers, the Sheets clients, the token Worker and mock mode.
- `cli-watch`: the `watch` loop, the `Profile` row, Telegram and the content PR. The other tabs it writes are in
  `cli-watch-sheets`, the push to Edelweiss and the raid sync in `cli-edelweiss`.
- `cli-shell`: the interactive shell, the Store and the Union Raid data.
- `ui-pages`: what every form page shares (store shape, save rules, NikkePicker).
- `ui-navigation`: routing, the Pulls, Raid (Union tab), News and Log pages.
- `ui-stats`: the Facts engine and how to add a fact. The card is in `ui-stats-card`, the per-tab sheet rules in
  `ui-stats-facts`, the Stats report in `ui-report`.

Plan work as an OpenSpec change (`openspec/changes/<name>/`); archiving it updates the specs. A fix with no
change folder that alters what a spec says edits that spec in the same commit: rewrite it to match the code
now, no changelog. Never read `openspec/changes/archive/` unless asked for history.

Formulas that live only in the sheet are in `docs/sheet-formulas.md`. Decisions worth not undoing are in
`docs/decisions/`.

## Sheet contract

- The Google Sheet is the only source of truth for logged data. Never add a server-side copy of
  it.
- Every write goes through one writer per part: `writeTabsAtEnd` in
  `ui/src/services/sheets/tabWriter.ts` and `write_rows` in `cli/src/shiniri_cli/sheets/writer.py`. They
  are ports of each other. Each one:
  - checks headers,
  - finds the next empty row at call time,
  - checks that the target is empty,
  - does one `values:batchUpdate` carrying the data and its `AuditLog` row, so the audit row
    exists only if the write landed.
- Append-only: never update, clear, insert or delete existing cells. The one structural change
  allowed is appending blank rows at the bottom of a tab whose grid is too short. Blank rows left
  by a failed write are harmless.
- CLI writes skip what the sheet already has, keyed on column A. A rerun must never duplicate
  rows. UI form writes do not skip (`docs/decisions/0014-ui-writer-does-not-dedupe.md`).
- Never hardcode row numbers. The sheet is live data and grows daily.
- The owner edits the sheet by hand: new tabs, header rows, and fixes to logged rows. Neither part
  ever creates tabs or edits rows.
- Sheet strings (tab names, headers, `source` values, slot names) must match the sheet
  verbatim. Ask for the exact text when unsure, never guess.
- Headers of tabs either part writes to are lowerCamelCase with no spaces (`bossElement`,
  `damage`). The owner renames old headers by hand, on both the real sheet and the copy.

## Branches

- `main` is what Cloudflare deploys. `develop` is the trunk and stays releasable, because a release
  fast-forwards `main` to it (`ui/CLAUDE.md`, Release).
- Each spec gets its own `feat/<name>` branch cut from `develop`. It merges back only when it can
  ship, so unfinished work never rides along with a hotfix.
- A hotfix branches from `develop`, merges back and releases on its own.

## Contract changes and releases

A change to the sheet contract (write behaviour, headers, tab names) updates `ui/` and `cli/` on
the same branch, under one spec. Say plainly when a change needs a manual sheet step, and that the
real sheet needs it before release.

Releases are web-only; see `ui/CLAUDE.md`. The CLI ships by the homeserver pulling `develop`.

## Formatting

Oxfmt, configured in `ui/.oxfmtrc.json`. `bun run format` from `ui/` formats `ui/`, the root Markdown
files, `mise.toml`, `docs/`, `openspec/` (without `openspec/changes/archive/`), and the CLI's `README.md`, `CLAUDE.md` and
`pyproject.toml`. `bun run check` checks the same files (then lints, typechecks and tests `ui/`), so run `bun run format` after editing docs too.

The CLI's Python is formatted and linted by Ruff, configured in `cli/pyproject.toml` (`cli/CLAUDE.md`, Checks).

## Agent skills

### Issue tracker

OpenSpec changes in `openspec/changes/`. No GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary as `Status:` lines (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context; ADRs live in `docs/decisions/` rather than `docs/adr/`. See `docs/agents/domain.md`.
