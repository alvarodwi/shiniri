# All Nikke art: every skin, every size

Branch: `feat/full-art` (from `develop`). CLI and docs only; no UI change, no sheet change.

## Goal

`assets.py` fetches every image size the CDN has for every Nikke skin, so a later Costumes page
revamp has the art in git. Today only the base `si` icon and the costume `mi` (skins `01`+) are kept.

## Non-goals

- No UI change. The Costumes page revamp that uses this art is a later spec.
- No resize or re-encode of CDN webp: `full` is kept at 2048×2048 as served (about 135 KB each,
  about 54 MB for the backfill). The encode rule stays: webp as-is, anything else `-q 82 -m 6`.
- `boss` failures stay log-only in the content PR (ADR 0007).
- No rename of the existing base icons `img/nikke/si/c{rid}.webp` (`nikkeIcon` reads them).

## Facts (checked 2026-12-06)

- 400 (Nikke, skin) pairs in the stored roledata: `resource_ids(store)` for skin `00` plus
  `costume_entries` (hidden costumes already excluded) for the rest.
- A random 25 of them all answered 200 `image/webp` for `si`, `mi` (skin `00` too) and `full`.

| kind | CDN path | file under `ui/public/img/` |
|---|---|---|
| `si` base | `character/si/si_c{rid:03}_00_s.webp` | `nikke/si/c{rid:03}.webp` (unchanged, from the CDN Nikke list) |
| `si` costume | `character/si/si_c{rid:03}_{skin:02}_s.webp` | `nikke/si/si_c{rid:03}_{skin:02}_s.webp` |
| `mi` | `character/mi/mi_c{rid:03}_{skin:02}_s.webp` | `nikke/mi/mi_c{rid:03}_{skin:02}_s.webp` (skin `00` new) |
| `full` | `character/full/c{rid:03}_{skin:02}.webp` | `nikke/full/c{rid:03}_{skin:02}.webp` |

## Design

- `KINDS = ("si", "mi", "full", "boss")`; `tools/assets.py --only full` works with no other change.
- One helper yields the (rid, skin) pairs from the store: skin `00` per `resource_ids`, then each
  `costume_entries` index. `si` (costume skins), `mi` and `full` build their jobs from it. The base
  `si` job keeps coming from the CDN Nikke list as now.
- `main_async`'s "run sync first" guard covers `full` too (`{"si", "mi", "full"} & kinds`).
- Content PR (`content_pr.publish_branch`): the blocking call becomes
  `kinds=("si", "mi", "full")`, same error message. The `boss` call is untouched.
- A missing file on the CDN is a failure like today: it blocks the content PR until it appears.

## Steps

1. `assets.py`: the pairs helper, costume `si` jobs, skin-`00` `mi` jobs, `full_jobs`, `KINDS`,
   guard. `roledata.image_path` stays as is or moves into the helper, whichever is shorter.
2. `content_pr.py`: add `"full"` to the blocking kinds.
3. Tests (`test_assets.py`, `test_content_pr.py`): jobs for a Nikke with two costumes cover
   `si`/`mi`/`full` for skins `00`, `01`, `02` with the paths above; hidden costumes give no jobs;
   `--only full` parses; a `full` failure blocks the PR, a `boss` failure does not.
4. Backfill, by the owner on this branch: `cd cli && uv run python tools/assets.py`, commit the
   images (about 800 new files, about 60 MB) in their own commit.
5. Docs: amend ADR 0007 (all skins, `full` kept at 2048 as served, `full` blocks the content PR and
   `boss` does not; drop "Full-art images: shelved" from Rejected). Then `sync-state` for
   `cli-tools.md` and `cli-watch.md`.

## Done when

`tools/assets.py` on a fresh checkout reports `failed 0`, `img/nikke/full/` has one file per pair,
and the content PR tests pass with `full` blocking.
