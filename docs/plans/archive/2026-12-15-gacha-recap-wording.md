# Gacha Recap wording

Status: done

The Gacha Recap note mixes balance changes and event counts in one `+n` format: "+20 HQ Mold"
(opened) reads like "+96 HQ shards" (stock grew). Ticket spending lumps recruit and advanced recruit
vouchers under one picture. UI only: no sheet or CLI change.

## Rules

- A signed figure (`+`/`−`) only on a balance change, which always shows "now X". Event rows show a
  plain number and the label says what happened.
- Each "spent" row sits right under its balance. When a currency has a spent row, its balance row
  shows even at 0 net change.

## Headline

Total recruit pulls in the span (Social + Event + Ordinary): `205 pulls since 20 Nov`. Molds are
not counted.

## Sections

1. **Gems and vouchers**: Gems → Gems spent (Event + Ordinary `gems`); Recruit vouchers → Recruit
   vouchers spent (Ordinary `tickets`, recruit voucher art); Advanced recruit vouchers → Advanced
   recruit vouchers spent (Event `tickets`, advanced voucher art).
2. **Mileage**: Gold mileage → Gold mileage spent (Exchange rows of that source × `SPARK`), same for
   Silver. "sparks hit" rows go.
3. **Molds opened**: `20` "HQ Molds opened", per type.
4. **Shards**: HQ, tower and Perfect shard balances, and the "… shards spent" rows.
5. **Pulls**: `1` "SSR from Social, 60 pulls", shown whenever a banner had pulls, 0 SSRs included;
   `1` "SSR from molds, 30 opened"; one `Copies from <source>` row per Exchange `source` and per
   Extra `source`.
6. **Spending**: "Total, n purchases", then per-type rows only when there is more than one type.
   `Costume Gacha` is a one-off purchase that gains the costume, like `Costume`, `Event Pass` and
   `Mission Pass`; the 6-purchase counter goes.

## Touches

`ui/src/services/recap/gachaRecap.ts`, its test, `ui/src/pages/RecapGacha.vue` (row art keys,
headline), `docs/state/ui-gacha-recap.md`.
