# 0010 No LLM summaries of patch notes

## Context

`cli/tools/summarize.py` ran one `claude -p` call per patch note and wrote a Markdown summary (new NIKKEs,
costumes, events, raids, shop, gameplay changes) to `cli/data/summaries/`. The owner read them to fill
`releaseDate` and `source` in `NikkeDatabase` and `CostumeDatabase`, and they were the only source of past
banner dates. The step was flaky: a summary could miss a banner (a Pilgrim rerun, a costume rerun), spell a
collab name differently from the sheet, or print JST dates a day off the game day. Banner names had to be
matched to the sheet by hand.

The game's own calendar (`GetCalendarDetail`, see `docs/cdn-map.md`) lists running and upcoming banners and
costume reruns with unix times and resource ids, so no text has to be read.

## Decision

- `summarize.py`, `summary_prompt.md` and `test_summarize.py` are removed. `data/summaries/` is no longer
  produced or read; the owner's existing files there are left alone.
- Banners come from the calendar (`banners` in the shell, `openspec/specs/cli-shell/spec.md`). The old banners were
  backfilled once from the summaries (`source: summary`, end dates cut by a day to game days) and
  are committed in `ui/public/banners.json`.
- `releaseDate` and costume `source` are filled from the banner in `data/banners.json`, or from the patch
  note itself in `data/parsed/news/` (`docs/new-patch.md`).

## Consequences

- The calendar never lists past banners, so `banners` must run at least every two weeks. A skipped run loses
  a banner for good; only a patch note read by hand can recover it.
- Banners before the backfill's reach, and banners the summaries missed (reruns, a banner that a summary
  named differently from the sheet), are not in `banners.json`. The Event page's soft lock then shows the full
  picker for those dates, so nothing is blocked.
- Events, raids, shop and gameplay changes are no longer summarised. The patch notes stay readable on the
  News page and in `data/parsed/news/`.
- Summaries can be brought back from git history if a need returns; nothing else depends on them.

## Rejected

- Keep the summaries beside the calendar. Two sources for one fact, one of them unreliable, and a paid
  Claude call per patch for text nobody now needs.
- Backfill reruns by re-prompting. The old notes are not worth another pass over 94 notes.
