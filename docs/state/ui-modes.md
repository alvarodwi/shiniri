# Modes page (`/journal/modes`)

Read-only. Shows the latest campaign stages and tower floors from `Profile`, and a simulation of how
long a manufacturer tower takes to give N shards. It writes nothing. Code: `ui/src/pages/Modes.vue`,
`ui/src/services/modes/modes.ts` (reads), `ui/src/services/modes/simulate.ts` (the simulation),
`ui/src/services/tower/rotation.ts` (open weekdays, `DAILY_LIMIT`, `FLOOR_CAP`).

**Progress.** Each value is the newest non-blank cell of its `Profile` column (`easyCampaign`,
`normalCampaign`, `hardCampaign`, `tribeTower`, `<corp>Tower`). Tower floors show against the cap.

**Shards held.** From `towerShardsOf` (the Molds page's count), so the two pages agree. A tower with no
usable `Profile` floor reads "No data".

**Simulation.** One N field, default 50. For each tower, normal and Perfect: every open day from the
start is fully cleared (3 floors), shards come from `towerGain`. Result: "Reached" (already held),
a date with days away, or "Not before cap" with the shards held at the cap. The start is the latest
`Profile` row's day (Profile is pooled before the tower run, so that day's clears still count). When
that row is older than today the days between are unknown, so the start is today and the page says when
`Profile` was last pooled. Future cap raises are not modelled.

**Floor cap.** `FLOOR_CAP` is a constant bumped by hand: 1550 for manufacturer towers, 1650 for Tribe,
as of the 2026-10-29 patch. The game raises both by 100 about every three months.
