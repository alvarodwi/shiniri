# Bugs found while testing the UI

Ticket 10 fixes these. One that writes wrong data to the sheet goes at the top.

## A refused tab switch still moves the focus

- What happens: with unsaved input on Pulls or Raid, an arrow key on the tabs asks to discard it. After Cancel the old tab
  stays open, but the focus is on the refused tab, which has `tabindex="-1"`.
- What should: the focus stays on the open tab.
- Steps: type into the Social form, press the right arrow on its tab, choose Cancel.
- Where: `onKey` in `ui/src/components/ChapterTabs.vue:33` focuses the picked tab without checking that its page accepted.
  Seen in `ChapterTabs` alone, with a parent that ignores the pick.

## Raid has no heading

- What happens: `/journal/raid` has no `<h2>`. Every other page has one, some as `sr-only`.
- What should: a hidden "Raid" heading, as Modes has.
- Steps: open Raid and list the headings with a screen reader.
- Where: the template of `ui/src/pages/RaidPage.vue`.
