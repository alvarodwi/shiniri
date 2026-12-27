# Design

## Context

Trial on 2026-12-28 in a scratch copy of `develop`, with Bun 1.5.0 and Vitest 5.1.0:

| Setup         | Tests     | Statements | Branches | Functions | Lines  | Files in lcov |
| ------------- | --------- | ---------- | -------- | --------- | ------ | ------------- |
| Node, V8      | 2473 pass | 98.41%     | 95.78%   | 97.74%    | 99.21% | 243           |
| Bun, Istanbul | 2473 pass | 98.41%     | 95.57%   | 97.74%    | 99.22% | 238           |

- The five files missing from Istanbul's report are `services/report/types.ts`, `types/ordinary.ts`, `types/sheet.ts`,
  `types/social.ts` and `vite-env.d.ts`.
- ESLint and vue-tsc passed on Bun. The production build and `vite --mode mock` also ran with no `node` on the `PATH`.
- `bun install` seeded from `yarn.lock` kept the version of every direct dependency.
- `wrangler dev` started on Bun but answered every request with 503. On Node, `/api/token` reached the Worker, which
  answered 403 because the copy had no `.dev.vars`.

## Goals / Non-Goals

**Goals:**

- The app installs, runs, checks and builds with no Yarn, and with no Node except for the local Worker.
- Every test still passes, none skipped or loosened for Bun.

**Non-Goals:**

- Raising or gating coverage.

## Decisions

**Bun as runtime too, not only as package manager.** `ui/bunfig.toml` sets `[run] bun = true`, as the siblings do. Rejected:
Node as the runtime, which keeps two toolchains for everything.

**Istanbul, not V8.** Vitest's docs say V8 coverage does not work on Bun, and Istanbul works on any runtime. SonarQube's branch
figure drops by about 0.2 points, because the two count branches differently.

**Wrangler alone on Node.** Bun's `fetch()` ignores the undici `dispatcher` that Miniflare needs
(<https://github.com/oven-sh/bun/issues/39247>). In `dev:full`, `wrangler dev` becomes:

```sh
mise x node@26.13.1 -- node node_modules/wrangler/bin/wrangler.js dev
```

`run.bun` puts a `node` that is really Bun first on the `PATH`, so a plain `node` or `wrangler` in a script does not work.
`mise x` puts the real one back; this was tried from inside `bun run`. The version lives in that script, and `node` leaves
`[tools]` in `mise.toml`. Rejected: dropping `run.bun`, which moves every tool back to Node on a computer that has it.

**Template scripts run with `bun --tsconfig-override=tsconfig.app.json`, without `tsx`.** The override resolves the `@/` alias. The
case script wrote the same file as the committed one, after Oxfmt.

**Mise tasks named `ui:*`, thin over the `package.json` scripts.** Each sets `dir = "ui"`, installs, then calls its script, so the
commands stay in one place. The prefix leaves room for `cli:*`. The tasks and their scripts:

| Task                                           | Script                   | Install             |
| ---------------------------------------------- | ------------------------ | ------------------- |
| `ui:dev`                                       | `dev`                    | `bun install`       |
| `ui:mock`                                      | `dev:mock`               | `bun install`       |
| `ui:full`                                      | `build`, then `dev:full` | `bun install`       |
| `ui:test`, `ui:format`, `ui:check`, `ui:build` | the same name            | `--frozen-lockfile` |

`ui:full` builds first because Wrangler needs `dist/`. Arguments pass through to the script, as in `mise run ui:test <path>`.
The hook, Cloudflare and `sonar` keep calling `bun run`. Rejected: `lint`, `typecheck` and `preview` tasks, since `ui:check`
and `ui:build` cover them.

**Only `sonar` loads `.env`.** It moves from the top of `mise.toml` into that task, as in `ntrsv`, so the new tasks never see
the SonarQube token.

**One lockfile.** `yarn.lock` seeds `bun.lock` and is then deleted, so the two cannot drift.

No ADR: reverting the branch undoes all of this.

## Risks / Trade-offs

- [`bun test` starts Bun's own runner, which is not what the tests are written for] → The docs say `bun run test`.
- [Cloudflare's documented default is Bun 1.2.15] → `BUN_VERSION` pins 1.5.0 in the dashboard.
- [The dashboard has one build command, and `main` needs Yarn until the release] → Change it just before pushing `main`.
- [Not tried yet: the Cloudflare build, the SonarQube scan, hot reload, sign-in through `dev:full`, the Anomaly template script] →
  Tasks cover hot reload and sign-in. The first release and the next scan show the first two. The Anomaly script needs the
  owner's screenshots, so it is checked when next used.

## Migration Plan

Contributors run `mise install`, then `bun install` in `ui/`.

At the release, the owner:

1. Sets the build variable `BUN_VERSION=1.5.0` and the build command `bun run build` in the Cloudflare dashboard, just before
   pushing `main`. The deploy command stays as it is.
2. Pushes `main`, and checks in the build log that Bun 1.5.0 installed from `bun.lock`.

A failed build leaves the live version up. Rollback: revert the merge and restore the build command `yarn build`.
