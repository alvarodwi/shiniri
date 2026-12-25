# Lint, format and Sonar, to the edelweiss standard

Status: ready-for-agent

Bring edelweiss's frontend measures here: its ESLint config, Oxfmt instead of Prettier, and SonarQube
scans. The CLI gets Ruff and its own scan. The reference is `../edelweiss` (a sibling checkout):
`frontend/eslint.config.js`, `frontend/.oxfmtrc.json`, `frontend/package.json`,
`frontend/sonar-project.properties`, `frontend/vite.config.ts` and `mise.toml`.

Branch: `feat/lint-format-sonar`, cut from `develop`. Tickets are in `2026-12-25-lint-format-sonar/`,
done in order, each in a fresh session. No sheet contract change and no manual sheet step.

## Decisions

- **ESLint:** edelweiss's config is the base, with no rule relaxed for shiniri. The code changes to fit it.
- **Import order:** `import-x/order` stays, as an addition to that base. `eslint-plugin-unused-imports`
  goes, since `noUnusedLocals` and `no-unused-vars` cover it.
- **Oxfmt:** `semi: false`, `singleQuote: true`, like edelweiss. Width stays 100, not edelweiss's 120, to
  keep the diff and `git blame` small. `sortTailwindcss` stays on, as Prettier's plugin did it.
- **Docs, YAML and TOML outside `ui/`** are formatted too, except `docs/plans/archive/`.
- **`yarn check`** means everything, as in edelweiss: format check, ESLint, typecheck, tests.
- **Pages:** every component in `ui/src/pages/` ends in `Page`, tabs included.
- **Ruff:** default format (width 88, double quotes), default lint rules plus `I`.
- **Hook:** pre-commit checks `cli/` as well as `ui/`, without coverage.
- **Sonar:** projects `shiniri-ui` and `shiniri-cli`, scanned by hand with `mise run sonar`, on `develop`
  only. It reports and blocks nothing.
- **Sonar version:** both scans send `version` from `ui/package.json`. Sonar counts new code from the last
  version change, and the CLI's own version never changes.
- **Coverage:** sent for both parts, `.vue` files included. The gate may fail on UI coverage until
  component tests exist, and that is accepted.
- **This repo is public.** The Sonar server's address and token live only in a gitignored root `.env`.
  Never write the address in a tracked file, this folder included.

## Out of scope

- Component tests for the UI: a later session.
- Fixing what the first Sonar scan reports: a follow-up, once it has run on `develop`.
- Import order and class sorting in edelweiss: `.scratch/import-order/spec.md` in that repo.

## After it ships

1. Merge to `develop` with a merge commit. A squash or rebase would break the hash in
   `.git-blame-ignore-revs`.
2. The owner copies `.env.example` to `.env`, fills in both values and runs `mise run sonar` on `develop`.
