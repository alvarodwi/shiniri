# 0009 The web app signs in through a service account behind Cloudflare Access

## Context

The web app used browser OAuth (Google Identity Services, scope `spreadsheets`). The consent screen
has to stay in Testing, because the same Google Cloud project holds other personal API keys. In
Testing the grant expires every 7 days and each consent goes through the "app is not verified"
screen. Verifying is not possible on a `*.workers.dev` origin. The sheet's owner is always the same
account and the app has one user, so a user-by-user sign-in buys nothing. The CLI already writes
with a service account.

## Decision

- The web app has one service account of its own, separate from the CLI's. The real sheet and the
  sheet copy are shared with it as Editor.
- One Cloudflare Worker serves the static assets and `GET /api/token`. It is configured by
  `ui/wrangler.jsonc` and deployed from `main` like before.
- `/api/token` verifies the `Cf-Access-Jwt-Assertion` header (team domain JWKS and the app's AUD)
  and returns 403 otherwise. It then mints a short-lived access token (scope `spreadsheets`) from
  the service account key, held as a Worker secret. Locally (`wrangler dev`) the JWT check is skipped.
- Cloudflare Access fronts the whole site, with an allowlist of the owner's email.
- The browser keeps calling Sheets directly. `writeTabsAtEnd`, the audit batching and the append-only
  contract are unchanged. `getToken` becomes a fetch to `/api/token`. Google Identity Services,
  `VITE_GOOGLE_CLIENT_ID` and the revoke call are removed.
- The old rule "no backend" now reads: no server-side copy of data, no fullstack framework, and the
  only server code is this one token-minting Worker. It stays so the app is never converted to
  Next.js or similar.

## Rejected

- Publish the consent screen to production. It would put the project's other keys at stake, and the
  app stays unverified anyway.
- A Worker that proxies every Sheets call. The key and token would never reach the browser and the
  Worker could pin the two sheet IDs, but it duplicates the `SheetsApi` surface behind a second API
  that must follow `cli/`. A minted token reaches only the sheets shared with the service account,
  which is narrower than today's account-wide OAuth token.
- A shared passphrase, or Google sign-in checked in the Worker, as the gate. The first is
  brute-forceable, the second brings the Google dependency back.
- Keeping OAuth as a fallback. It would keep the unverified screen alive.

## Revisit when

- The app gets a second user (the allowlist and the shared service account stop fitting).
- A minted token leaks or the owner wants the Worker to enforce append-only. Move to the proxy then.
