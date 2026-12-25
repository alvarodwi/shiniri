# 04: Ruff for the CLI

Status: ready-for-agent
Blocked by: 03 (both edit the hook)

Spec: `../2026-12-25-lint-format-sonar.md`

## What to build

- `ruff` in the `dev` group of `cli/pyproject.toml`, through `uv add --dev`, pinned to an exact version,
  so an update never reformats by surprise. The trial used `0.17.8`.
- `[tool.ruff.lint] extend-select = ["I"]`. Everything else stays at Ruff's defaults.
- The pre-commit hook runs `uv run ruff format --check`, `uv run ruff check` and `uv run pytest` from
  `cli/` when a commit touches `cli/`. Today it exits early unless `ui/` changed. A commit touching both
  runs both, and a failure in either stops the commit.
- Docs: Checks in `cli/CLAUDE.md` and `CONTRIBUTING.md`, and what the hook covers in `ui/CLAUDE.md`.

## Commits

1. Ruff, its config, the hook and the docs.
2. Only what `uv run ruff format` changed.
3. Commit 2's full hash in `.git-blame-ignore-revs`.

Commits 1 and 2 can't both pass the new hook in that order, so put the hook change in commit 3.

## Facts from a trial

- `ruff format` changes 8 of 56 files.
- `ruff check` with `I` gives one finding, an unused `noqa` (`RUF100`), fixed by `--fix`.
- The 462 tests take about 20 seconds with coverage on.
- `cli/start.sh` runs `uv sync --frozen`, which installs the dev group, so the homeserver gets Ruff too.
  That is harmless; leave `start.sh` alone.

## Acceptance

- [ ] `uv run ruff format --check`, `uv run ruff check` and `uv run pytest` pass from `cli/`.
- [ ] The hook runs the right checks for a commit touching only `cli/`, only `ui/`, both and neither.
