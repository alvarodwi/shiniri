# Bugs found while testing the UI

All 30 were fixed in ticket 10. Each entry describes the bug as it was found and ends with what was done.

## Decisions

Settled with the owner on 26 December 2026. An entry not named here is fixed as it describes.

1. Dates left open past the reset (midnight WIB on Spending): an empty form moves to the new day. A form with input keeps its
   date and shows a note with a "Use today" button. A date picked by hand holds for the rest of that game day, and for as long
   as the form has input; after that the same two rules apply to it.
2. Failed reads: every form shows the error with a "Read the sheet again" link above Save, which keeps what was typed. "Try again"
   shows only after a failed save. Save stays enabled where a form can be saved without the read. The Outpost calculators and the
   Database get a way to read again too.
3. A Solo Raid season logged on another device: the form stays on its season until "Read the sheet again" is pressed, then moves on with
   the input kept. It never moves by itself, since Save would then log the same season twice.
4. Pull form previews: a form reads again on return only if another form saved since its last read. The message of a failed save stays.
5. Report, Facts, Recaps and Heatmap: the in-memory copy is dropped each time a page opens and on Retry. A period or filter change
   still reads nothing new.
6. Banners: the page says that it is reading, or that the read failed with a "Try again", and keeps the banners on show. A missing file is a
   failed read. Event and Other still take any failure as no banners.
7. Fields are locked while a form saves, on every form that clears itself after a save.
8. Level after a number that is not a multiple of 5: the choices show the real gain (+3, +8, +13, +18 from 102).
9. Raid Rush: a season with an unknown weakness is left out of the total, and an alert names it.
10. Escape on the Nikke sheet and the swipe on the costume strip are fixed even if Chrome doesn't reproduce them; the entry then says so.
11. One `fix:` commit per cause, not per entry. Each entry still gets its own test and a line on what was decided.

## A form left open past the reset logs on the day before

- What happens: a form takes today's date once, when its store is made. Left open, or left and opened again in the same session,
  it still saves on the old day. On the Level tab it is easy to miss: the date is a line of text, which still reads
  "Logged for 20 Dec 2026." with the field closed. Seen there: opened on 20 December, saved on the 21st, both rows
  dated the 20th. The other forms show the date in its field. Spending does the same past midnight WIB, as it goes by the calendar
  day: opened on the 21st, left for Banners and opened again on the 22nd, it saved on the 21st.
- What should: a date the user didn't pick follows the game day, or the form points out that it is an older one.
- Steps: open the Level tab, wait past the reset (03:00 WIB), pick +10, Save.
- Where: `date: gameDay()` in the state of `ui/src/stores/levelStore.ts`, and in the Anomaly, Gear, Event, Exchange, Molds, Ordinary,
  Other, Social and Solo Raid stores (seen in their code, not tried). `newEntry` in `ui/src/stores/spendingStore.ts`. `showDateField` in
  `ui/src/components/level/LevelForm.vue` compares with a `gameDay()` that nothing makes it read again.
- **Fixed.** Decision 1. `components/DayNote.vue` on every form, tested for all of them in `forms.test.ts`.

## A refused tab switch still moves the focus

- What happens: with unsaved input on Pulls or Raid, an arrow key on the tabs asks to discard it. After Cancel the old tab
  stays open, but the focus is on the refused tab, which has `tabindex="-1"`.
- What should: the focus stays on the open tab.
- Steps: type into the Social form, press the right arrow on its tab, choose Cancel.
- Where: `onKey` in `ui/src/components/ChapterTabs.vue:33` focuses the picked tab without checking that its page accepted.
  Seen in `ChapterTabs` alone, with a parent that ignores the pick.
- **Fixed.** As described. The focus goes to the tab that is open after the pick.

## Raid has no heading

- What happens: `/journal/raid` has no `<h2>`. Every other page has one, some as `sr-only`.
- What should: a hidden "Raid" heading, as Modes has.
- Steps: open Raid and list the headings with a screen reader.
- Where: the template of `ui/src/pages/RaidPage.vue`.
- **Fixed.** As described.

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
- **Fixed.** Decision 4. `usePullForm` in `stores/pullForm.ts`.

## A pull form whose read failed cannot try again

- What happens: the button reads "Try again: Save session" but is disabled, since there are no Nikkes to save with. Switching
  tabs doesn't read again either. Only leaving Pulls, or a reload of the page, does. The same happens when a save lands and
  the read after it fails. Spending has the same button, but a purchase typed in full can still be saved, with "Try again: Save
  spending" though no save failed.
- What should: a way to read the sheet again, as Costumes and Log have, and "Try again" only after a failed save.
- Steps: open Pulls while the sheet can't be read, then restore the connection.
- Where: `failed` in `ui/src/components/SaveButton.vue` doesn't tell a failed load from a failed save, and
  `loadForm` in `ui/src/stores/pullForm.ts` sets the same status for both. The same `onMounted` as above.
- **Fixed.** Decision 2. `reread` on the store tells a failed read from a failed save.

## A day that cannot be read on Anomaly shows the wrong day, or an old error

- What happens: on a logged day, "Log the next day" or a new date whose read fails changes the date but keeps showing the
  runs of the day before, with no error. On an open day the error does show, but it stays after a later date is
  read without trouble. Nothing wrong can be saved: a save reads the day again.
- What should: the error shows in both cases with a way to try again, the old runs go, and a read that works clears the error.
- Steps: open Anomaly on a logged day, cut the connection, press "Log the next day".
- Where: the watch on `store.date` in `ui/src/pages/AnomalyPage.vue` only sets `store.error`, and `readDay` in
  `ui/src/stores/anomalyStore.ts` keeps `loggedRows` when it fails. The page shows `store.error` only without runs or in
  the save bar, which a logged day doesn't have.
- **Fixed.** Decision 2. `openDay` in `stores/anomalyStore.ts`.

## A day another device logged is refused on Anomaly without a word

- What happens: when a save finds the day already logged, the page switches to the logged runs and never says the save was
  refused. After "Log the next day", the open form then reads "Already logged for 2026-12-20." and "Try again: Save 5 runs for
  21 Dec 2026". Nothing is written twice.
- What should: the logged view says why the save did not go through, and the message goes with its day.
- Steps: open Anomaly on two devices, save on one, then on the other, then press "Log the next day".
- Where: `save` in `ui/src/stores/anomalyStore.ts` sets `error`, which `ui/src/pages/AnomalyPage.vue` shows only without runs or
  in the save bar. Same cause as the entry above, so fix them together.
- **Fixed.** The logged view shows why, and the message goes with its day.

## Anomaly offers "Try again" for a save that landed

- What happens: when a save lands and the read after it fails, the form starts over with an error. If the last run needs no
  gear (Kraken), the button is enabled and reads "Try again: Save 5 runs for 20 Dec 2026", though the note says the runs are
  saved. Pressing it is safe: the day is read again and refused.
- What should: a way to read the sheet again, not to save.
- Steps: save a day that ends on Kraken, with the connection cut right after the write.
- Where: `save` in `ui/src/stores/anomalyStore.ts` leaves the status of the failed `load`. Like the pull forms above.
- **Fixed.** Decision 2.

## The Level tab says "Nothing logged yet." when the log could not be read

- What happens: after a failed read of `LevelLog`, the form says "Nothing logged yet.", asks for a first level by hand and offers "Try
  again: Save level", which is disabled until a level is typed. Nothing wrong can be saved: a save reads the log again. When a
  save lands and the read after it fails, the same button is enabled for the level just saved, and pressing it is refused.
- What should: say that the log could not be read, with a way to read it again. The calculators on Outpost have no way to
  read again either.
- Steps: open `/journal/outpost?tab=level` while the sheet can't be read.
- Where: `load` in `ui/src/stores/levelStore.ts` leaves `last` empty, and `ui/src/components/level/LevelForm.vue` reads that as an empty
  log. `ui/src/pages/OutpostPage.vue` reads only in `onMounted`. Like the pull forms above.
- **Fixed.** Decision 2, on the Pace note and both calculators too.

## The Level tab cannot save after a level that is not a multiple of 5

- What happens: with 102 as the last row of `LevelLog`, the choices +5 to +20 mean 107 to 122. None is a milestone, so Save stays
  disabled with "Pick how many levels you gained.", whatever is picked. Only a row typed into the sheet by hand can cause this.
- What should: the choices lead to the next milestones, 105 to 120, which `levelSteps` can already log.
- Steps: end `LevelLog` on 102, open the Level tab, pick +10.
- Where: `jumps` in `ui/src/components/level/LevelForm.vue` and `load` in `ui/src/stores/levelStore.ts` add to the last level as it is.
- **Fixed.** Decision 8. `levelChoices` in `services/level/levelRows.ts`.

## The Tower Sim counts from yesterday when the page stays open past the reset

- What happens: Refresh reads the new floors, but the days still count from the day the tab was first opened, so the first
  date can be yesterday, called "today".
- What should: count from the current game day, as the Pace note on Outpost does.
- Steps: open the Tower Sim, wait past the reset, press Refresh.
- Where: `today` in `ui/src/pages/ModesSimPage.vue` is set once, and `<KeepAlive>` in `ui/src/pages/ModesPage.vue` keeps it.
- **Fixed.** Counts from `useToday`, which follows the game day while the page is open.

## One manufacturer tower without a floor takes the answer from all four in the Tower Sim

- What happens: when one tower column of `Profile` has no floor up to 2 December 2026, every tower reads "No data", beside its
  floor.
- What should: only that tower has no data, as `docs/state/ui-modes.md` says.
- Steps: clear one tower column of `Profile` in the sheet copy, open the Tower Sim.
- Where: `towerShardsOf` in `ui/src/services/molds/moldRows.ts` returns null for all molds at the first one it can't count. The Mold form
  uses it too.
- **Fixed.** As described. The Gacha Recap then also shows the shards of the towers that do have a floor.

## A tower a few floors short reads 100% on Modes

- What happens: at floor 1545 of 1550 the row says "5 to go" and "100%".
- What should: 100% only when the tower is cleared.
- Steps: open Modes with a tower at 1543 to 1549.
  Tribe does the same at 1642 to 1649 of 1650.
- Where: `Math.round` on the share in `ui/src/pages/ModesProgressPage.vue`.
- **Fixed.** As described: 99% at most until it is cleared.

## The first level ever logged is asked for as "Levels gained"

- What happens: with an empty `LevelLog`, the field takes the level itself, such as 205, under the label "Levels gained".
- What should: a label that asks for the synchro level.
- Steps: open the Level tab on a sheet with no levels.
- Where: the `v-else` label for `level-target` in `ui/src/components/level/LevelForm.vue`. `OutpostPage.test.ts` finds the field by it.
- **Fixed.** The label is "Synchro level".

## A failed save on Solo Raid reads as a failed read on Rush

- What happens: after a refused or failed save, Rush says "Couldn't read the sheet again, so this is the last read.", though no
  read failed. Back on Solo, the form is empty but still shows the error and "Try again: Save season".
- What should: Rush speaks only of reads, and discarding the entry discards its error.
- Steps: fill in Solo, cut the connection, Save, switch to Rush and choose OK.
- Where: `ui/src/pages/RaidRushPage.vue` takes any `error` status as a failed read, and `discard` in
  `ui/src/stores/soloRaidStore.ts` keeps `error` and `status`. `discard` also runs when nothing was typed, so it can't just clear
  them: the error of a failed read has to stay.
- **Fixed.** As described. The error of a failed read stays.

## Solo Raid cannot read the sheet again once it has seasons

- What happens: opened after Rush, with a read that fails, Solo shows the form with the error and a disabled "Try again: Save
  season". It has no way to read again; Rush does. Likewise, a season logged on another device is refused with "Season 37 is
  already logged.", and the form stays on 37 with an enabled button that is refused every time. Only leaving Raid, or a
  reload of the page, moves it on. Nothing wrong is saved.
- What should: a way to read the sheet again in both cases, keeping what was typed.
- Steps: open Rush, cut the connection, open Solo. Or fill in Solo on two devices and save on both.
- Where: `unread` in `ui/src/pages/SoloRaidPage.vue` needs a season of null, `save` in `ui/src/stores/soloRaidStore.ts` doesn't load after a
  refusal, and `<KeepAlive>` in `ui/src/pages/RaidPage.vue` runs `onMounted` once per visit. Like the pull forms above.
- **Fixed.** Decisions 2 and 3.

## An old Solo Raid bookmark does nothing while Raid is open

- What happens: with Raid open on Union, `/#/solo-raid` in the same browser tab changes the address to `/journal/raid?view=solo` and
  nothing else. The query stays.
- What should: Solo opens and the address is clean, as from any other page. A changed Solo form still asks.
- Steps: open Raid on Union, type `/#/solo-raid` in the address bar.
- Where: `ui/src/pages/RaidPage.vue` reads `route.query.view` once, in its setup. `ui/src/pages/OutpostPage.vue` does the same with `tab` (seen
  in its code, not tried).
- **Fixed.** As described, on Outpost too, and on Pulls, which had the same fault.

## Solo Raid shows a save button without a form

- What happens: when the only season in the sheet isn't a number, the page says so and hides the form, but still shows "Fill
  in the rest of the form to save." and Save season.
- What should: no save bar without a form.
- Steps: a `SoloRaid` tab with one row, its season "next".
- Where: the `v-if` of the save bar in `ui/src/pages/SoloRaidPage.vue`.
- **Fixed.** As described.

## The Raid Rush total can count a weakness it doesn't list

- What happens: a weakness typed by hand that isn't one of the five, such as "Ice", counts in the total, but the lines under it leave it
  out, so they don't add up.
- What should: the total and its lines agree.
- Steps: a 2026 season with the weakness "Ice", open Rush. Seen in the code, not tried.
- Where: `rushTotal` in `ui/src/services/soloRaid/rush.ts` keeps any weakness, `rushLines` in `ui/src/pages/RaidRushPage.vue` only
  `WEAKNESSES`.
- **Fixed.** Decision 9.

## The arrow keys stop working in the print viewer

- What happens: on Costumes, after a tap turns the card, the arrow keys do nothing. On Costumes and the Database, the same happens after
  the ‹ or › tape reaches either end. Escape and the tapes still work.
- What should: the arrow keys step for as long as the viewer is open.
- Steps: open a costume, tap the card, press the right arrow. Or open the second Nikke in the Database, press ‹, then the
  right arrow. Both seen in Chrome.
- Where: the focused element turns `inert` or `disabled`, so the focus falls to the page, and the keys no longer reach the `<dialog>`
  that listens in `ui/src/components/PrintViewer.vue`. happy-dom can't show it: the tests send the keys to the dialog itself.
- **Fixed.** The viewer listens on the window while it is open.

## Escape may stop closing the Nikke sheet after a pick is taken off

- What happens: "Remove Rapi" and "Clear all" go away or are disabled when pressed, so the focus can leave the sheet, and Escape with it.
  Seen in the code. A try in Chrome was inconclusive.
- What should: Escape closes the sheet for as long as it is open.
- Steps: open the sheet of a form that takes several Nikkes, pick one, take it off again, press Escape.
- Where: `@keydown.esc` on the panel in `ui/src/components/nikke/NikkeSheet.vue`, which has no focus trap (its comment says so).
- **Fixed.** Decision 10. Reproduced in Chrome after both "Remove" and "Clear all", and gone with the fix there.

## A swipe over the costume strip may change the Nikke

- What happens: in the Database viewer, scrolling a long strip of costumes sideways also counts as a swipe, which steps to the next
  Nikke. Seen in the code, not tried on a phone.
- What should: a swipe on the strip only scrolls it.
- Steps: on a phone, open a Nikke with more costumes than fit, and swipe the strip.
- Where: `swipeEnd` in `ui/src/components/PrintViewer.vue` takes any touch in the dialog.
- **Fixed.** Decision 10. Reproduced in Chrome with touch emulation and a strip made longer by hand (Rapi turned to Anis), and gone with the fix
  there. Not tried on a phone.

## Banners says nothing is running while it doesn't know

- What happens: while `banners.json` loads, and when it can't be read, the page says "nothing running right now" and "to be
  announced". A Refresh that fails also takes away the banners on show.
- What should: say that it is reading, or that the read failed, and keep what was read. `docs/state/ui-costumes-banners.md` records
  the two empty parts for a missing file as intended, so this needs the owner's decision.
- Steps: open Banners, cut the connection, press Refresh.
- Where: `readBanners` in `ui/src/services/banner/banners.ts` gives an empty list for any failure.
- **Fixed.** Decision 6.

## Banners counts from yesterday when the page stays open past the reset

- What happens: Refresh reads the file again, but the days left still count from the day the page was opened.
- What should: count from the current game day.
- Steps: open Banners, wait past the reset, press Refresh.
- Where: `today` in `ui/src/pages/BannersPage.vue` is set once. Like the Tower Sim above.
- **Fixed.** Like the Tower Sim.

## A failed read of the Database cannot be tried again

- What happens: the page shows only the error. Leaving it and coming back, or a reload, reads again.
- What should: a "Try again", as Costumes has.
- Steps: open the Database while the sheet can't be read.
- Where: the `role="alert"` line in `ui/src/pages/DatabasePage.vue`.
- **Fixed.** As described.

## A release date that isn't a date reads "Invalid Date"

- What happens: a costume with the release date "TBA" gets the month head "Invalid Date" and "Released Invalid Date" on its back. A
  Nikke does the same in the Database viewer. Seen in the code, not tried.
- What should: count as undated.
- Steps: type "TBA" as a release date in the sheet copy.
- Where: `cellToIsoDate` in `ui/src/services/anomaly/anomalyRows.ts` passes on any text, and the pages format it.
- **Fixed.** As described, for costumes and Nikkes.

## What is typed on Spending while it saves is lost

- What happens: the fields stay open while the button reads "Saving…". When the save lands, the form starts over, and a name, SSR,
  note or date typed meanwhile is gone. The row that lands is right.
- What should: keep what was typed after Save, or close the fields while saving.
- Steps: save a Music Pack on a slow connection, and type the next name before it lands.
- Where: `save` in `ui/src/stores/spendingStore.ts` replaces `entry` once the write lands. The pull forms may do the same (not tried).
- **Fixed.** Decision 7, on every form that starts over after a save.

## A sheet on the Log can stay old after Refresh

- What happens: when Refresh is pressed on one sheet while the other still reads older saves, and that other one is opened before
  its read ends, it keeps its old saves and loads no more. It says neither that there are more nor that the log ends. Another Refresh or
  switching sheets helps.
- What should: the opened sheet is read again.
- Steps: on a slow connection, scroll Gacha until it reads more, open Journal, press Refresh, open Gacha at once.
- Where: `reset` in `ui/src/stores/logStore.ts` marks a busy sheet too, `open` then skips it for being busy, and `more` doesn't mark
  it as loaded again.
- **Fixed.** As described.

## The Report, Facts, Recap and Heatmap keep old figures after a save or a Refresh

- What happens: once read, a tab's columns are kept until the page is reloaded. After a save in the app, or "Refresh all" on Data, the
  Report still shows the figures from before, in every period, and so do Facts. Both Recaps and the Heatmap read the same way (seen in the code, not
  tried). Data says "the next visit reads the sheet again".
  A fact that failed on a missing header can't be tried again either: Retry reads the same kept header row after it was fixed in the sheet (seen in the
  code, not tried).
- What should: all of them read again after a save, a Refresh and a Retry. `docs/state/ui-stats.md` records keeping them for the session as
  intended, so this needs the owner's decision.
- Steps: open the Report, save pulls on Social, open the Report again.
- Where: `memoRanges` in `ui/src/services/sheets/tabReader.ts`, made once in `ui/src/stores/statsStore.ts`, sits above the read cache and is
  never emptied. `show` in `ui/src/stores/reportStore.ts` also keeps a section that was read. `statsStore.test.ts` has a test for the
  one read per session.
- **Fixed.** Decision 5. A missing header also drops its tab from the read cache, which kept the old header row as well.

## The Report shows the old period's figures under the new one while another section is read

- What happens: a period picked while another section is still being read leaves the figures of the period before in place, with no
  "Reading…", until that read ends.
- What should: say that it is reading, or show the new period at once, since its columns are there already.
- Steps: on a slow connection, open the Report, open Special, go back before it is read, pick 2025.
- Where: `setPeriod` in `ui/src/stores/reportStore.ts` puts the new figures in the same queue as the reads, and leaves the section `ready`.
- **Fixed.** It says "Reading…" from the moment the period changes.
