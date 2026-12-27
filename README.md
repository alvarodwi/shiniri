# shiniri

Live at <https://shiniri.varoa.my.id/>. It is a personal app behind Cloudflare Access, so
only the owner can sign in.

shiniri logs NIKKE progress into one Google Sheet, the _NIKKE Progression Journal_ (plus a second
sheet for gacha). The sheet is the only copy of the data. Two parts write to it, append-only:

- [`ui/`](ui/README.md): the web app for logging farming runs, pulls and gear by hand, and for
  reading the logged data back as facts and a stats report (Vue, deployed on Cloudflare).
- [`cli/`](cli/README.md): a shell for union raid data, plus a `watch` mode that logs the daily
  profile, clears, union raids and the Nikke databases to the sheet (Python, runs on a homeserver).

## How it fits together

```
 web app (ui/) ──┐                    ┌── blablalink (game data)
                 ├──▶  Google Sheet ◀─┤
 watch (cli/) ───┘   (source of truth)└── CDN reference files
```

Each part has one writer (`writeTabsAtEnd` in `ui/`, `write_rows` in `cli/`; ports of each other).
A write checks the headers, finds the next empty row, checks that the target is empty, and sends
the data and its `AuditLog` row in one request, so the audit row exists only if the write landed.
Nothing existing is ever updated or deleted. The full contract is in `CLAUDE.md`.

## Layout

```
CLAUDE.md             shared sheet contract and development flow
CONTRIBUTING.md       branches, commits, checks, release
GLOSSARY.md           the project's vocabulary
PRODUCT.md            what the app is for
DESIGN.md             the web app's design system
openspec/specs/       how each module works now
openspec/changes/     planned changes, and finished ones in archive/ for history
docs/decisions/       decisions worth not undoing
docs/cdn-map.md       what the blablalink CDN serves
docs/sheet-formulas.md  formulas that live only in the sheet
docs/new-patch.md     what to do by hand after each game patch
ui/                   the web app
cli/                  the CLI
```

To work on it, start with `CONTRIBUTING.md`.
