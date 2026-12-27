# shiniri ui

Live at <https://shiniri.varoa.my.id/>. It sits behind Cloudflare Access, so only the
owner can sign in.

Personal input app for NIKKE progress. It writes straight into Google Sheets, and the sheet is the
only copy of the data. The app keeps no database of its own. Phone-first.

Pages, by header group:

- **Journal**: Anomaly (the day's runs and gear drops), Gear, Equip (compare equipment sets), Level
  (synchro level-ups), Outpost (box and level-up calculators, read-only), Raid (solo raid log and a
  read-only union raid viewer).
- **Gacha**: Pulls (six forms: Social, Event, Ordinary, Mold, Exchange, Extra), Costumes, Banners,
  Spending.
- **Info**: News (patch and developer notes) and Log (the audit trail of every save).
- **Facts**: one computed fact at a time, from the logged data.
- **Stats**: a report of a year (or all time) in nine sections.

How the pages are grouped and what each form writes is in
[`../openspec/specs/ui-navigation/spec.md`](../openspec/specs/ui-navigation/spec.md) and the other `ui-*`
specs beside it.

Stack: Vue 3, Vite, UnoCSS, Pinia, TypeScript. Static assets plus one Worker
route (`GET /api/token`) that mints a service account token. Cloudflare Access is the only access control.

## Try it without a sheet

```sh
bun install
bun run dev:mock
```

Open the URL Vite prints. The app starts signed in on a fake in-memory sheet, a banner says so, and
nothing is sent to Google. Everything resets on reload.

## Google Cloud setup (once)

1. Create a project in Google Cloud console and enable the **Google Sheets API**.
2. Create a service account (its own, not the CLI's) and a JSON key. Share the real sheets and the
   copies with its email as Editor.

## Local development

Needs Bun 1.5.0: `mise install` gets the version pinned in `../mise.toml`. Only the local token flow below needs Node, and mise
fetches it. See `CLAUDE.md`.

Run from `ui/`:

```sh
cp .env.example .env.local   # fill in both values
bun install
bun run dev
```

`.env.local` takes two spreadsheet ids: `VITE_JOURNAL_SHEET_ID` (the Progression Journal) and
`VITE_GACHA_SHEET_ID` (the Nikke Gacha Tracker). Point both at **copies** (File > Make a copy). The
real sheets are live data, so test writes should never land there. A stale copy is fine; it only
needs the same tab layout.

### Mise tasks

These run from anywhere in the repo and install the packages first:

| Task                      | Does                                                                      |
| ------------------------- | ------------------------------------------------------------------------- |
| `mise run ui:dev`         | `bun run dev`                                                             |
| `mise run ui:mock`        | `bun run dev:mock`                                                        |
| `mise run ui:full`        | `bun run build`, then `bun run dev:full` (see the local token flow below) |
| `mise run ui:test <path>` | `bun run test`, for every test without a path                             |
| `mise run ui:format`      | `bun run format`                                                          |
| `mise run ui:check`       | `bun run check`                                                           |
| `mise run ui:build`       | `bun run build`                                                           |

## Audit log tab (once per spreadsheet)

Every save also appends a row to an `AuditLog` tab in the spreadsheet it wrote to, and the Log page
reads them. Create the tab by hand with this header row in A1:D1, in each of the two spreadsheets,
real and copy:

```
savedAt | form | ranges | rows
```

Without it, every save to that spreadsheet is refused: a missing tab shows `Sheets API 400: Unable to parse range: 'AuditLog'!A1:D1`, and a wrong header shows a header error. Timestamps are stored as text, `YYYY-MM-DD HH:mm:ss` in WIB.

## Deploy (Cloudflare)

1. Connect the GitHub repo in the Cloudflare dashboard (Workers & Pages). Production branch: `main`.
2. Build settings live in the dashboard: root directory `ui`, build command `bun run build`. The
   Worker config is `wrangler.jsonc`.
3. Build variables (Settings, Build, Build variables and secrets): `BUN_VERSION`, the version pinned in
   `../mise.toml` (`1.5.0`), and `VITE_JOURNAL_SHEET_ID` and `VITE_GACHA_SHEET_ID`, both set to the **real** sheets. Vite bakes `VITE_*` values in at build
   time, so redeploy after changing them.
4. Worker secret `SERVICE_ACCOUNT_KEY`: the full JSON key. Fill `TEAM_DOMAIN` and `POLICY_AUD` in
   `wrangler.jsonc`.
5. Zero Trust, Access: create an application on the site's hostname with an email allowlist.

Local token flow (optional): copy `.dev.vars.example` to `.dev.vars`, run `bun run build` once (wrangler needs `dist/`), then `bun run dev:full`.
It starts wrangler on :8788 and Vite together; Vite proxies `/api` to it and the Access check is skipped.

## Checks

Run from `ui/`:

```sh
bun run format && bun run check && bun run build
```

Once per clone, `git config core.hooksPath .githooks` enables a pre-commit hook that runs `bun run check`
when a commit touches `ui/`, and the CLI's checks when it touches `cli/`. The release steps are in `CLAUDE.md`.
