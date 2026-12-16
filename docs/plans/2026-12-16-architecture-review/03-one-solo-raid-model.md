# Solo Raid still parsed twice

Status: needs-triage

## Files

- `ui/src/services/soloRaid/soloRaidRows.ts` (`toRecords`, `SoloRecord`, `parseDamage`,
  `parseRank`) and `ui/src/services/soloRaid/rush.ts` (`rushYears`, `rushTotal`, `bestSeason`), used
  by `pages/RaidRush.vue` and `pages/SoloRaid.vue` through `stores/soloRaidStore.ts`.
- `ui/src/services/stats/soloRaidFacts.ts`: the Solo Raid facts.
- `ui/src/services/recap/period.ts`: Recap's period and year logic.

## Friction

The tab reader removed the worst of it: both sides now read SoloRaid unformatted by column name, and
Rush's month-text parsing is gone. What remains:

- Damage: Rush parses the cell as text (`parseDamage(s.damage)`), the facts use
  `Number(t.damage?.[i])`.
- `soloRaidFacts.ts` still indexes columns by hand (`t.damage?.[i]`, `t.season?.[i]`) instead of
  `rowsOf`.
- `rushYears` buckets seasons by year on its own, apart from Recap's period logic.

## Direction

One SoloRaid record (a numeric damage, the parsed rank) built once by `toRecords`, consumed by both
Rush and the facts. Rush as a sibling of Recap, the way Gacha Recap sits next to Journal Recap.

## Benefit

One parser per cell; the next yearly recap starts from a shared record instead of a third copy.

## Open questions

- `SoloRecord.damage` is text because the form and `damageDelta` show what was typed; does a numeric
  field replace it or sit beside it?
- Whether Rush's year span really matches Recap's `period`, or only looks like it.
