# shiniri ui

Live at <https://shiniri.varoa-dwi.workers.dev/>.

Personal input app for NIKKE farming logs. It writes straight into Google Sheets, and the sheet is
the only copy of the data. The app keeps no database of its own.

Current forms:

- **Anomaly Interception**: the day's runs, written to the `Anomaly` tab of _NIKKE Progression
  Journal_.

Stack: Vue 3, Vite, UnoCSS, Pinia, TypeScript. Static assets plus one Worker
route (`GET /api/token`) that mints a service account token. Cloudflare Access is the only access control.

## Google Cloud setup (once)

1. Create a project in Google Cloud console and enable the **Google Sheets API**.
2. Create a service account (its own, not the CLI's) and a JSON key. Share the real sheet and the
   copy with its email as Editor.

## Local development

Needs Node 24 or newer (developed on 26.13.1); Vitest 5 does not run on Node 23 or 25. See `CLAUDE.md`.

Run from `ui/`:

```sh
cp .env.example .env.local   # fill in both values
yarn install
yarn dev
```

Point `VITE_JOURNAL_SHEET_ID` in `.env.local` at a **copy** of the journal (File > Make a copy). The
real sheet is live data, so test writes should never land there. A stale copy is fine; it only
needs the same tab layout.

## Audit log tab (once per spreadsheet)

Every save also appends a row to an `AuditLog` tab in the same spreadsheet, and the Log page reads
it. Create the tab by hand with this header row in A1:D1, in both the real sheet and the copy:

```
savedAt | form | ranges | rows
```

Without it, every save is refused: a missing tab shows `Sheets API 400: Unable to parse range: 'AuditLog'!A1:D1`, and a wrong header shows a header error. Timestamps are stored as text, `YYYY-MM-DD HH:mm:ss` in WIB.

## Deploy (Cloudflare)

1. Connect the GitHub repo in the Cloudflare dashboard (Workers & Pages). Production branch: `main`.
2. Build settings live in the dashboard: root directory `ui`, build command `yarn build`. The
   Worker config is `wrangler.jsonc`.
3. Build variables (Settings, Build, Build variables and secrets): `VITE_JOURNAL_SHEET_ID` set to the
   **real** sheet. Vite bakes `VITE_*` values in at build time, so redeploy after changing them.
4. Worker secret `SERVICE_ACCOUNT_KEY`: the full JSON key. Fill `TEAM_DOMAIN` and `POLICY_AUD` in
   `wrangler.jsonc`.
5. Zero Trust, Access: create an application on the site's hostname with an email allowlist.

Local token flow (optional): copy `.dev.vars.example` to `.dev.vars`, run `yarn build` once (wrangler needs `dist/`), then `yarn dev:full`.
It starts wrangler on :8788 and Vite together; Vite proxies `/api` to it and the Access check is skipped.

## Checks

Run from `ui/`:

```sh
yarn format && yarn lint && yarn check && yarn build && yarn test
```
