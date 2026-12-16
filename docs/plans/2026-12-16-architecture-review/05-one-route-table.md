# Every page edits three route lists

Status: needs-triage

## Files

- `ui/src/router/nav.ts`: `NAV` links (label, icon, group).
- `ui/src/router/index.ts`: `routes`. Order matters: `/stats/:group` must stay below
  `/stats/heatmap` and `/stats/recap`.
- `ui/src/router/nav.test.ts`: asserts exact label lists, so every new page breaks it by design.
- `ui/src/router/redirects.ts`: renames add a redirect here too.

## Friction

`router/nav.ts` and `nav.test.ts` change in a large share of recent commits. Each new page writes its
path in three hand-synced places; the ordering rule lives only in a comment and a reader's memory.

## Direction

One route table of `{ path, group, label, icon, component }` that generates both `NAV` and
`routes`. `nav.test.ts` checks invariants instead of labels: every link resolves to a route, every
group's `to` is one of its links, the `:group` catch-all comes last.

## Benefit

Small: each edit today is mechanical. Mostly removes the test churn.

## Open questions

- Routes with no nav link (pull forms open through `Pulls`, `?view=` tabs on Raid): does the table
  allow entries without a label?
