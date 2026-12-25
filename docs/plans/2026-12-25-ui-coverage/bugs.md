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

## A save on one pull form leaves the other forms' previews stale

- What happens: after a save on Event, an Ordinary or Exchange tab opened earlier still counts the gems and mileage from
  before it (seen: 6,000 gems instead of 3,000). The stage preview on Exchange is read at the same moment, so it can be stale too.
  It goes the other way too: a save on Ordinary or Exchange leaves Event stale. Only the previews are wrong: a save reads
  the copies again.
- What should: the previews count every save made in the app.
- Steps: open Ordinary, switch to Event, save 10 pulls paid in gems, switch back to Ordinary.
- Where: the forms load in `onMounted`, which `<KeepAlive>` in `ui/src/pages/PullsPage.vue` runs once per visit to Pulls.
  `docs/state/ui-navigation.md` records that as a gotcha. Loading in `onActivated` would fix it, at the cost of more reads.
  But `loadForm` clears `error`, so coming back to a form would then erase the message of a failed save.

## A pull form whose read failed cannot try again

- What happens: the button reads "Try again: Save session" but is disabled, since there are no Nikkes to save with. Switching
  tabs doesn't read again either. Only leaving Pulls, or a reload of the page, does. The same happens when a save lands and
  the read after it fails.
- What should: a way to read the sheet again, as Costumes and Log have, and no "Try again" on a button that can't.
- Steps: open Pulls while the sheet can't be read, then restore the connection.
- Where: `failed` in `ui/src/components/SaveButton.vue` doesn't tell a failed load from a failed save, and
  `loadForm` in `ui/src/stores/pullForm.ts` sets the same status for both. The same `onMounted` as above.

## A day that cannot be read on Anomaly shows the wrong day, or an old error

- What happens: on a logged day, "Log the next day" or a new date whose read fails changes the date but keeps showing the
  runs of the day before, with no error. On an open day the error does show, but it stays after a later date is
  read without trouble. Nothing wrong can be saved: a save reads the day again.
- What should: the error shows in both cases with a way to try again, the old runs go, and a read that works clears the error.
- Steps: open Anomaly on a logged day, cut the connection, press "Log the next day".
- Where: the watch on `store.date` in `ui/src/pages/AnomalyPage.vue` only sets `store.error`, and `readDay` in
  `ui/src/stores/anomalyStore.ts` keeps `loggedRows` when it fails. The page shows `store.error` only without runs or in
  the save bar, which a logged day doesn't have.

## A day another device logged is refused on Anomaly without a word

- What happens: when a save finds the day already logged, the page switches to the logged runs and never says the save was
  refused. After "Log the next day", the open form then reads "Already logged for 2026-12-20." and "Try again: Save 5 runs for
  21 Dec 2026". Nothing is written twice.
- What should: the logged view says why the save did not go through, and the message goes with its day.
- Steps: open Anomaly on two devices, save on one, then on the other, then press "Log the next day".
- Where: `save` in `ui/src/stores/anomalyStore.ts` sets `error`, which `ui/src/pages/AnomalyPage.vue` shows only without runs or
  in the save bar. Same cause as the entry above, so fix them together.

## Anomaly offers "Try again" for a save that landed

- What happens: when a save lands and the read after it fails, the form starts over with an error. If the last run needs no
  gear (Kraken), the button is enabled and reads "Try again: Save 5 runs for 20 Dec 2026", though the note says the runs are
  saved. Pressing it is safe: the day is read again and refused.
- What should: a way to read the sheet again, not to save.
- Steps: save a day that ends on Kraken, with the connection cut right after the write.
- Where: `save` in `ui/src/stores/anomalyStore.ts` leaves the status of the failed `load`. Like the pull forms above.

## A picked piece follows its run to another boss (owner to decide)

- What happens: on Anomaly, a piece picked for one boss is kept when the run's boss changes, with the new boss's slot: "Tetra
  Defender Helmet" becomes "Tetra Defender Boots", complete and ready to save. It is also kept through "No drop" and back.
- What should: perhaps ask for the gear again after a boss change, since it is another drop.
- Steps: pick the gear of an Ultra run, then change its boss to Harvester.
- Where: `applyToRun` in `ui/src/services/anomaly/anomalyRows.ts` patches the boss and leaves `gear`.
