# Archived plans from before OpenSpec

One folder per plan, moved as written: `proposal.md` is the old design or spec, `tasks.md` the old
implementation plan, `NN-*.md` its tickets. None has spec deltas, and unticked boxes were never
kept up to date, so `openspec validate --archived` complains about them. Text inside still names the
old paths: `docs/plans/<name>-design.md` is now `<name>/proposal.md`, and `docs/state/<module>.md` is
`openspec/specs/<module>/spec.md`. Changes archived later are not listed here.

| change | module | status | superseded by |
| --- | --- | --- | --- |
| 2026-12-25-lint-format-sonar | repo tooling (CONTRIBUTING.md, ui/CLAUDE.md, cli/CLAUDE.md) | implemented |  |
| 2026-12-25-ui-coverage | ui-pages and every other ui doc | implemented |  |
| 2026-12-12-solo-raid-rank-optional | ui-journal | implemented |  |
| 2026-12-12-outpost-level-pace | ui-outpost, ui-navigation, ui-journal | implemented |  |
| 2026-12-11-event-banner-type | ui-gacha | implemented |  |
| 2026-12-02-banners-page | ui-pages, ui-navigation | implemented |  |
| 2026-11-29-banner-lock | cli-shell, ui-pages | implemented (summary backfill removed) |  |
| 2026-11-29-union-raid-viewer | ui-navigation | implemented |  |
| 2026-11-23-cloudflare-pages | sheet-writer (deploy) | implemented |  |
| 2026-11-22-sheet-name-normalization | sheet-writer | implemented |  |
| 2026-11-21-monorepo | sheet-writer (repo layout) | implemented |  |
| 2026-11-20-sheet-grid-growth | sheet-writer | implemented |  |
| 2026-11-20-sheet-grid-and-quota | sheet-writer | implemented |  |
| 2026-11-19-audit-log | sheet-writer | implemented |  |
| 2026-11-19-mock-mode | sheet-writer (mock) | implemented |  |
| 2026-11-23-navigation | ui-navigation | implemented |  |
| 2026-11-21-monorepo | sheet-writer (repo layout) | partially (Netlify part superseded) | 2026-11-23-cloudflare-pages |
| 2026-11-23-costume-database | cli-watch | implemented |  |
| 2026-11-22-spending-page | ui-pages | implemented |  |
| 2026-11-22-overcore-on-save | ui-pages | implemented |  |
| 2026-11-22-acquisitionlog-formula | sheet-formulas | implemented (sheet only) |  |
| 2026-11-21-sparebody-other | ui-pages | implemented |  |
| 2026-11-21-social-page | ui-pages | implemented |  |
| 2026-11-21-roster-log | cli-watch | implemented |  |
| 2026-11-21-overcore-history-dupetracker | sheet-formulas | implemented (sheet only) |  |
| 2026-11-21-ordinary-page | ui-pages | implemented |  |
| 2026-11-21-nikke-database-cli | cli-watch | implemented |  |
| 2026-11-21-name-sweep-cli | cli-tools | implemented |  |
| 2026-11-21-molds-page | ui-pages | implemented |  |
| 2026-11-21-image-assets | cli-tools | implemented |  |
| 2026-11-21-gacha-tracker | sheet-formulas | partially (roadmap) |  |
| 2026-11-21-gacha-sheet-ui | ui-pages | implemented |  |
| 2026-11-21-event-page | ui-pages | implemented |  |
| 2026-11-21-collab-aliases | sheet-formulas | implemented (sheet only) |  |
| 2026-11-21-cdn-url-tool | cli-tools | implemented |  |
| 2026-11-21-allpulls-formula | sheet-formulas | implemented (sheet only) |  |
| 2026-11-20-watch-shutdown | cli-watch | implemented |  |
| 2026-11-20-watch-reference-sync | cli-watch | implemented |  |
| 2026-11-20-union-to-sheet | cli-watch | implemented |  |
| 2026-11-20-clears-to-sheet | cli-watch | implemented |  |
| 2026-11-19-special-placeholder | ui-navigation | abandoned |  |
| 2026-11-19-solo-raid | ui-pages | implemented |  |
| 2026-11-19-shell-groups | cli-shell | partially | 2026-11-20-clears-to-sheet |
| 2026-11-19-profile-tracking | cli-watch | implemented |  |
| 2026-11-19-level-logs | ui-pages | implemented |  |
| 2026-11-19-gear-logger | ui-pages | implemented |  |
| 2026-11-19-form-limits | ui-pages | implemented |  |
| 2026-11-19-anomaly-once-a-day | ui-pages | implemented |  |
| 2026-11-18-union-raid | cli-shell | implemented |  |
| 2026-11-18-split-union-damage | cli-shell | implemented |  |
| 2026-11-18-rebrand-shiniri-cli | cli-shell | implemented |  |
| 2026-11-18-full-damage-numbers | cli-shell | implemented |  |
| 2026-11-18-computed-cdn-urls | cli-shell | implemented |  |
| 2026-11-18-clear-screen | cli-shell | implemented |  |
| 2026-11-18-blablalink-cli | cli-shell | partially | 2026-11-20-clears-to-sheet |
| 2026-11-17-anomaly-logger | ui-pages | implemented (lock replaced) | 2026-11-19-anomaly-once-a-day |
| 2026-12-08-gacha-recap | ui-gacha-recap | implemented |  |
| 2026-12-15-gacha-recap-wording | ui-gacha-recap | implemented |  |
| 2026-12-16-tab-reader | sheet-writer | implemented |  |
| 2026-12-21-live-union-push | cli-edelweiss | implemented |  |
| 2026-12-24-hard-mode-sync | cli-edelweiss | implemented |  |
| 2026-12-20-edelweiss-push | cli-edelweiss | implemented |  |
