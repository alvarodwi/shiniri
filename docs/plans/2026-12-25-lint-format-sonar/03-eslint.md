# 03: Edelweiss's ESLint config, and one `yarn check`

Status: ready-for-agent
Blocked by: 02

Spec: `../2026-12-25-lint-format-sonar.md`

## What to build

**Config.** Replace `ui/eslint.config.js` with edelweiss's. Keep every rule, the `src/utils/**` import
block included. Drop only its `samples/**` block, since that folder doesn't exist here. Ignore the build
output the current config ignores. Then add our `import-x/order` as an `error`, options unchanged.
Remove the dependencies this leaves unused: check `@eslint/js`, `eslint-plugin-unused-imports`,
`globals` and `typescript-eslint`.

**Fixes.** No disabling comments and no relaxed rules. The one existing `vue/no-v-html` comment in the
News page stays if the rule still applies.

**`yarn check`.** `oxfmt --check && yarn format:docs --check && yarn lint && yarn typecheck && yarn test`.
Keep `--max-warnings 0` on `lint`. The pre-commit hook then runs only `yarn check` for `ui/`.

**Docs.** Checks in `ui/CLAUDE.md` and `CONTRIBUTING.md`, plus the import rules: `@/` instead of `../`,
and `utils/` holds logic only.

## Facts from a trial

Findings before ticket 02, 88 of them auto-fixable:

| Rule                                                            | Count                      |
| --------------------------------------------------------------- | -------------------------- |
| `no-unnecessary-type-assertion`                                 | 88 (the auto-fixable ones) |
| `no-base-to-string`                                             | 28                         |
| `vue/multi-word-component-names`                                | 24 (gone after 02)         |
| `no-floating-promises`                                          | 17                         |
| `unbound-method`                                                | 14                         |
| `eqeqeq`                                                        | 8                          |
| `require-await`                                                 | 7                          |
| `no-restricted-imports`                                         | 6                          |
| `prefer-promise-reject-errors`, `restrict-template-expressions` | 2 each                     |
| `no-explicit-any`                                               | 1                          |

- **`eqeqeq`:** `x == null` also matches `undefined`. Keep both cases unless the type rules one out.
- **`no-base-to-string`:** it comes from sheet cells typed `unknown`. Type a cell once as what the Sheets
  API returns (string, number, boolean or missing) and use that type, rather than casting at each place.
- **`no-floating-promises`:** decide each one. Handle a promise that can fail; use `void` only where a
  failure is already handled inside.
- **`no-restricted-imports`:** `@/` works for all 6, also outside `src/`: `@/../../GLOSSARY.md?raw` and
  `@/../scripts/png`. In `readCases.test.ts` change only the imports: it also holds the string
  `../../../scripts/` as a file path, and changing that breaks 6 tests.
- **The cut scripts:** plain `node` can't resolve `@/`, so `scripts/cut-*.ts` now run with
  `yarn dlx tsx --tsconfig tsconfig.app.json scripts/<name>.ts`. For `cut-case-templates.ts` the output
  was identical to plain `node`'s. Update the run lines in both scripts and the comments in
  `readScreenshot.ts` and `readCases.ts` that explain the relative import.
- **Files outside the TypeScript projects:** `uno.config.ts` and `scripts/*.ts` fail to parse until a
  tsconfig includes them. The scripts import from `src/`, so they need the `@/` path, the DOM lib,
  `vite/client` and `node` types. Adding them to `tsconfig.node.json` as it is gives type errors.

## Acceptance

- [ ] `yarn check` and `yarn build` pass from `ui/`, with no new `eslint-disable`.
- [ ] `cut-case-templates.ts` run with `tsx` writes the same file as plain `node` did before the change.
      Then restore the committed `caseTemplates.ts`.
- [ ] In mock mode, a save on one Journal form and one Pulls form still works.
