# 01: Oxfmt replaces Prettier

Status: ready-for-agent
Blocked by: none

Spec: `../2026-12-25-lint-format-sonar.md`

## What to build

- `ui/.oxfmtrc.json`, from edelweiss's, with `printWidth: 100`, `sortTailwindcss: {}` and
  `ignorePatterns` of `public/**` plus what `ui/.prettierignore` still needs.
- Remove `prettier`, `prettier-plugin-tailwindcss`, `.prettierrc` and `.prettierignore`. Add `oxfmt`
  pinned at `0.84.0`. Keep `eslint-config-prettier`: edelweiss uses it to turn off formatting rules.
- Scripts in `ui/package.json`: `format` is `oxfmt && yarn format:docs`. `format:docs` runs from the repo
  root with `ui/`'s config, as edelweiss's does. `check` is `oxfmt --check && yarn format:docs --check`
  for now; ticket 03 widens it.
- `format:docs` covers the root Markdown files, `mise.toml`, `docs/` without `docs/plans/archive/`,
  `cli/README.md`, `cli/CLAUDE.md` and `cli/pyproject.toml`. Not `cli/config/` or `cli/data/`.
- Docs: replace the Formatting section of the root `CLAUDE.md`. Update the Prettier line in
  `ui/CLAUDE.md` and Checks in `CONTRIBUTING.md`.

## Commits

1. The tool swap and the docs text.
2. Only what `yarn format` changed, with nothing by hand.
3. `.git-blame-ignore-revs` with commit 2's full hash, and a line in `CONTRIBUTING.md`:
   `git config blame.ignoreRevsFile .git-blame-ignore-revs`, once per clone.

## Facts from a trial

- With class sorting on, 9 files in `ui/` change. About 36 docs and TOML files change, mostly in
  `docs/decisions/`.
- `GLOSSARY.md` is parsed by `ui/src/services/glossary/glossary.ts`. The trial left it unchanged.

## Acceptance

- [ ] `yarn check`, `yarn lint`, `yarn typecheck`, `yarn build` and `yarn test` pass from `ui/`.
- [ ] `docs/plans/archive/` and `ui/public/` are untouched.
- [ ] `git grep -i prettier` finds only `eslint-config-prettier`, the archive, this plan, `ui/yarn.lock`
      and `ui/public/`.
