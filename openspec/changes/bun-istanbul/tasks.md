# Tasks

Work on `chore/bun-istanbul`, cut from `develop`. Commands run from `ui/` unless a task says otherwise. The pre-commit hook
runs the full check, so commit groups 1 and 2 together.

## 1. Bun replaces Yarn

- [x] 1.1 Run `bun install` with `yarn.lock` present to create `bun.lock`, then `trash` `yarn.lock` and `.yarnrc.yml` and
      remove `packageManager` from `package.json`. Verify: `bun install --frozen-lockfile` passes, and every direct dependency
      has the version `yarn.lock` had.
- [x] 1.2 Add `bunfig.toml` with `[run] bun = true`, and replace `node` with `bun = "1.5.0"` in `mise.toml`. Verify:
      `bun run build` passes with no `node` on the `PATH`.
- [x] 1.3 Replace `yarn` with `bun run` in the scripts of `package.json` and in `.githooks/pre-commit`. Verify:
      `shellcheck .githooks/pre-commit` reports nothing new, and `bun run format:docs --check` passes the flag on.
- [x] 1.4 In `dev:full`, start Wrangler as design.md describes. Verify, with ports 8788 and 5173 free: after `bun run build`,
      `bun run dev:full` serves the app, the sign-in button works without saving anything, and stopping it leaves no process
      behind.
- [x] 1.5 In the `sonar` task of `mise.toml`, use `bun -p`, `bun install --frozen-lockfile`, `bun run test --coverage` and
      `bunx @sonar/scan@5.1.0`, for the CLI scan too. Verify: `mise tasks info sonar` shows no `yarn` or `node`.
- [x] 1.6 Replace the Yarn commands in code comments, the mock mode error in `vite.config.ts` and the env examples, and the `tsx`
      commands at the top of `scripts/cut-*.ts`. Drop the Yarn entries from `.gitignore`. Verify:
      `bun --tsconfig-override=tsconfig.app.json scripts/cut-case-templates.ts`, then `bun run format`, leaves
      `caseTemplates.ts` unchanged in git.
- [x] 1.7 Update the commands in `CLAUDE.md`, `CONTRIBUTING.md`, `PRODUCT.md`, `ui/CLAUDE.md`, `ui/README.md` and the Notes of
      `openspec/specs/sheet-writer/spec.md`. Turn the Node section of `ui/CLAUDE.md` into one on Bun: the pinned version, Node
      only for Wrangler and why, and `bun run test` instead of `bun test`. Add `BUN_VERSION` and the new build command to the
      deploy steps. Verify: `git grep -iwE 'yarn|corepack'` finds only `openspec/changes/`.

## 2. Istanbul coverage

- [x] 2.1 Replace `@vitest/coverage-v8` with `@vitest/coverage-istanbul` at Vitest's version, and set `provider: 'istanbul'` in
      `vite.config.ts` with a comment saying why. Verify: `bun run test --coverage` passes every test, writes
      `coverage/lcov.info` and reports at least 99.2% of lines.

## 3. Mise tasks

- [x] 3.1 Add the `ui:*` tasks of design.md to `mise.toml`, each with a description, and load `.env` only in `sonar`. Verify from the
      repo root: `mise tasks` lists them, `mise run ui:check` and `mise run ui:build` pass, `mise run ui:test src/services/mock`
      runs only those tests, `ui:dev`, `ui:mock` and `ui:full` each serve the app and leave no process behind when stopped, and
      `mise env` shows no `SONAR_` name.
- [x] 3.2 Document the tasks in `CONTRIBUTING.md` and `ui/README.md`. Verify: every task named there is in `mise tasks`.

## 4. Whole-change checks

- [ ] 4.1 With `bun run dev:mock`, edit a component. Verify: the browser updates without a full reload. Undo the edit.
- [ ] 4.2 From a clean clone of the branch, run `bun install --frozen-lockfile`, `bun run check` and `bun run build`. Verify: all
      pass.
- [ ] 4.3 Run `bun run format`, then `openspec validate --all` from the repo root. Verify: it passes, and `git status` shows no
      unexpected changes.

## Workflow follow-up

- Archive the change on this branch before it merges to `develop`.
- After the merge, `mise run sonar` on `develop` checks that SonarQube still reads the coverage.
- At the release, the owner follows the Migration Plan in design.md.
