# Contributing

This repo holds two parts: `ui/` (web app) and `cli/` (CLI). Branch and commit rules cover both.

## Branches

- `develop` is the integration branch. Branch `feat/<name>` or `fix/<name>` from it and merge back
  into it with a merge commit, never a fast-forward: `git merge --no-ff feat/<name>`.
- Once per clone: `git config branch.develop.mergeOptions --no-ff`, which stops a merge into `develop` from
  fast-forwarding. Because of it, update `develop` with `git pull --ff-only`: a plain `git pull` would add a merge commit.
- `main` is production for the web app. Cloudflare builds and deploys every push to `main` that
  changes `ui/`.
- The CLI ships by the homeserver pulling `develop`. It has no release step.

## Commits

Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, `style:` (formatter output only).

## Checks

- Once per clone: `git config core.hooksPath .githooks`. The pre-commit hook then runs
  `bun run check` when a commit touches `ui/`, and Ruff (check only) and pytest when it touches `cli/`.
- Once per clone: `git config blame.ignoreRevsFile .git-blame-ignore-revs`, so `git blame` skips the
  formatting commits.
- Web app, from `ui/`: `bun run format && bun run check && bun run build`. `bun run check` runs the format check, ESLint, the
  typecheck and the tests. Import from `@/` instead of `../`, and keep `src/utils/` to logic only. For
  changes that write to the sheet, also log a few runs against a **copy** of the journal and
  confirm the rows land directly below the existing data, with nothing else changed.
- The same from anywhere in the repo, installing the packages first: `mise run ui:format`, `mise run ui:check` and
  `mise run ui:build`. `mise run ui:test <path>` runs only the tests under that path. `mise tasks` lists them all.
- Docs: `bun run format` from `ui/` also formats the files outside `ui/` that `CLAUDE.md` lists under
  Formatting, and `bun run check` checks them. Run it after a docs-only change, since the hook runs `bun run check` only for commits that touch `ui/`.
- CLI, from `cli/`: `uv run ruff format && uv run ruff check && uv run pytest`.
- After a merge to `develop`, `mise run sonar` scans both parts into SonarQube. It runs only on `develop` and needs
  `SONAR_HOST_URL` and `SONAR_TOKEN` in a root `.env`, copied from `.env.example`. It reports and blocks nothing.

## Release (web app only)

The steps are in `ui/CLAUDE.md`, under "Release".
