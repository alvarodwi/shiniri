# Proposal

Status: ready-for-agent

## Why

The web app needs Node and Yarn, while the sibling projects `ntrsv`, `edelweiss` and `okura` run on Bun with Istanbul
coverage. One toolchain across them means one set of commands and versions to keep.

## What Changes

- **BREAKING (contributors)**: Bun `1.5.0`, pinned in `mise.toml`, replaces Yarn as package manager and Node as the runtime
  of Vite, Vitest, ESLint, Oxfmt and vue-tsc. Yarn's files go.
- `@vitest/coverage-istanbul` replaces `@vitest/coverage-v8`.
- `dev:full` runs Wrangler alone on Node, through mise, because `wrangler dev` does not work on Bun.
- The pre-commit hook, the `sonar` task (its CLI scan included), the script comments and the docs use the Bun commands.
- Cloudflare builds with Bun.
- New mise tasks run the web app from anywhere in the repo: `ui:dev`, `ui:mock`, `ui:full`, `ui:test`, `ui:format`,
  `ui:check` and `ui:build`.

Out of scope:

- Bun's own test runner. Vitest stays.
- The CLI and its Python coverage.
- Any change to the app or the Worker, and package upgrades beyond the coverage swap.

No manual step on the sheet, on the copy or the real one. The release does need a manual step in the Cloudflare dashboard
(design.md, Migration Plan).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. App behaviour stays the same, so the change sets `skip_specs: true`. Only the Notes of `sheet-writer` name Yarn
commands, and a task updates them.

## Impact

- Dependencies: `@vitest/coverage-istanbul` in, `@vitest/coverage-v8` out. `ui/bun.lock` replaces `ui/yarn.lock`.
- Tooling: `ui/package.json`, `ui/bunfig.toml`, `ui/vite.config.ts`, `ui/.yarnrc.yml`, `ui/.gitignore`, `mise.toml`,
  `.githooks/pre-commit`, the Cloudflare build settings.
- Comments: `ui/scripts/cut-*.ts`, `ui/.dev.vars.example`, `ui/.env.mock`, `ui/src/vite-env.d.ts`, `ui/src/services/mock/`.
- Docs: `CLAUDE.md`, `CONTRIBUTING.md`, `PRODUCT.md`, `ui/CLAUDE.md`, `ui/README.md`,
  `openspec/specs/sheet-writer/spec.md`.
