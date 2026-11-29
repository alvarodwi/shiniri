# Service account sign-in behind Cloudflare Access (design)

Branch: `feat/service-account-auth`, cut from `develop`. Decision and rationale: `docs/decisions/0009`.
Not a sheet-contract change: the writer is untouched.

## Goal
No Google consent screen in the web app. One user, gated by Cloudflare Access.

## Changes
1. `ui/wrangler.jsonc` and `ui/src/worker.ts`: static assets plus `GET /api/token`. Verify the Access
   JWT, then mint a `spreadsheets` token from the service account key (Worker secret
   `SERVICE_ACCOUNT_KEY`; vars `TEAM_DOMAIN`, `POLICY_AUD`). The JWT check is skipped under
   `wrangler dev`. Cover the verify and mint logic with a Vitest test.
2. `ui/src/services/google/auth.ts`: `getToken` fetches `/api/token` and keeps the sessionStorage
   cache, `hasFreshToken` and the forced refresh. Drop GIS, `gis.d.ts`, the popup timeout and revoke.
3. Sign-out becomes the Access logout link. A failed `/api/token` shows "Session expired, reload".
4. Remove `VITE_GOOGLE_CLIENT_ID` (`vite-env.d.ts`, `.env.example`) and the README OAuth-origin step.
5. Mock mode unchanged. `.dev.vars.example` for `wrangler dev` against the sheet copy.
6. Docs: reword the "no backend" and "no wrangler file" lines in `ui/CLAUDE.md`; update
   `docs/state/sheet-writer.md` (sign-in, env, storage); README deploy section.

## Manual steps (all before this branch merges and releases)
1. Create a new service account, share the real sheet and the copy with its email as Editor.
2. Add its key as the Worker secret `SERVICE_ACCOUNT_KEY`.
3. Create the Access app on the site's hostname with an email allowlist (check `workers.dev` is
   supported for the account).
4. Set `TEAM_DOMAIN` and `POLICY_AUD`.
5. Confirm the dashboard deploy picks up `wrangler.jsonc` without changing the build settings.
6. After a working release, delete the OAuth client in Google Cloud.

## Check by hand
Sign in through Access, save one row to the copy, wait for the token to age past the 5 min margin and
save again, then reload with an expired Access session.
