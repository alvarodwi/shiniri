# 05: Sonar scans for both parts

Status: ready-for-agent
Blocked by: 04

Spec: `../2026-12-25-lint-format-sonar.md`

This repo is public. The Sonar server's address must not appear in any tracked file or commit message.

## What to build

**Secrets first.** In the root `.gitignore`: `.env`, `.sonar-config.json`, `.scannerwork/`, and the
coverage output of both parts. None of them is ignored today. Then a root `.env.example` with empty
`SONAR_HOST_URL=` and `SONAR_TOKEN=`, saying the token is a user token from SonarQube, My Account,
Security. Don't add edelweiss's `.sonar-config.json`, which holds the address.

**`mise.toml`.** `[env] _.file = ".env"`, which mise accepts when the file is missing. A `sonar` task
modelled on edelweiss's:

- stops unless on `develop`, and unless both variables are set,
- reads the version from `ui/package.json` and sends it with both scans as `sonar.projectVersion`,
- `ui/`: `yarn install --immutable`, `yarn test --coverage`, then `yarn dlx @sonar/scan@5.1.0`,
- `cli/`: `uv run pytest --cov=. --cov-report=xml`, then the same scanner. `cli/` has no `package.json`.
  If `yarn dlx` won't run there, run it from `ui/` with `-Dsonar.projectBaseDir` pointing at `cli/`.

**`ui/`.** `@vitest/coverage-v8`, matching the installed Vitest. Coverage settings in `vite.config.ts` as
in edelweiss: `src/**/*.{ts,vue}`, without tests and `src/main.ts`, reporters `text-summary` and
`lcovonly`. `ui/sonar-project.properties` with key `shiniri-ui`, the same exclusions as the coverage
settings, and edelweiss's ignore of `typescript:S9383`, which ESLint's `no-floating-promises` covers.

**`cli/`.** `pytest-cov` in the dev group. `cli/sonar-project.properties` with key `shiniri-cli`, sources
`src,tools`, tests `tests`, `sonar.python.version=3.14` and
`sonar.python.coverage.reportPaths=coverage.xml`.

**Docs.** In `CONTRIBUTING.md`: after a merge to `develop`, `mise run sonar` scans both parts, reports and
blocks nothing, and the gate may fail on UI coverage until component tests exist.

## Facts from a trial

- Use `--cov=.`, run from `cli/`. With `--cov=shiniri_cli --cov=tools`, `src/shiniri_cli/assets.py` and
  `tools/assets.py` both appear as `assets.py`, so Sonar could mix them up. `--cov=.` gives full paths.
- CLI coverage is 92% over `src` and `tools`.
- `tools/cdn.py` is imported by no test and is missing from the `--cov=.` report.
- 2 of 109 UI test files mount a component.

## Acceptance

- [ ] `yarn check` passes from `ui/`, and the three CLI checks pass from `cli/`.
- [ ] `yarn test --coverage` writes `ui/coverage/lcov.info`; the CLI command writes `cli/coverage.xml`
      with paths starting `src/` and `tools/`. Git sees neither.
- [ ] `mise run sonar` stops with a clear message on this branch.
- [ ] `git grep` finds no private address in tracked files.

The first real scan needs `develop` and a token, so it is the owner's step after the merge. Check then
that both projects appear, with coverage, and that both `assets.py` files have their own figure. If the
scan may not create projects, the owner creates the two keys in SonarQube first.
