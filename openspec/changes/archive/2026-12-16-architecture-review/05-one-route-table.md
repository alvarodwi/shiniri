# Every page edits three route lists

Status: wontfix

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

## Outcome

Won't fix. The friction is small: `router/nav.ts` changed in 4 of the last 100 commits, each a new
page, and each edit is two mechanical lines. The ordering rule is not real: vue-router ranks static
paths above `/stats/:group` whatever the list order, and `nav.test.ts` already pins that case. A
table would still need entries with no link (`/stats/:group`) and would tie nav order to route order.

The real cost, test churn, is fixed on its own: `nav.test.ts` no longer asserts exact label lists. It
checks that every link resolves to a page, each group's `to` is one of its links, and every link
sits in its own group. Redirects stay in `redirects.ts`.
