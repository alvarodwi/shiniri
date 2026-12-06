import type { TabSpec } from '@/config/sheets'
import { ACQUISITION_FACTS } from '@/services/stats/acquisitionFacts'
import { ANOMALY_FACTS } from '@/services/stats/anomalyFacts'
import { CAMPAIGN_FACTS } from '@/services/stats/campaignFacts'
import { COSTUME_FACTS } from '@/services/stats/costumeFacts'
import { DUPE_FACTS } from '@/services/stats/dupeFacts'
import { EVENT_FACTS } from '@/services/stats/eventFacts'
import { EXCHANGE_FACTS } from '@/services/stats/exchangeFacts'
import { EXTRA_FACTS } from '@/services/stats/extraFacts'
import { FURNACE_FACTS } from '@/services/stats/furnaceFacts'
import { GEAR_FACTS } from '@/services/stats/gearFacts'
import { LEVEL_FACTS } from '@/services/stats/levelFacts'
import { MOLD_FACTS } from '@/services/stats/moldFacts'
import { ORDINARY_FACTS } from '@/services/stats/ordinaryFacts'
import { OVERCORE_FACTS } from '@/services/stats/overcoreFacts'
import { PROFILE_FACTS } from '@/services/stats/profileFacts'
import { PULL_FACTS } from '@/services/stats/pullFacts'
import { ROSTER_FACTS } from '@/services/stats/rosterFacts'
import { SOCIAL_FACTS } from '@/services/stats/socialFacts'
import { SOLO_RAID_FACTS } from '@/services/stats/soloRaidFacts'
import { SPECIAL_FACTS } from '@/services/stats/specialFacts'
import { SPENDING_FACTS } from '@/services/stats/spendingFacts'
import { TOWER_FACTS } from '@/services/stats/towerFacts'
import { UNION_RAID_FACTS } from '@/services/stats/unionRaidFacts'

// A fact is the code-defined catalog entry; see docs/decisions/0008. `reads` names the tab and the
// header-named columns it needs; compute gets those columns (cells below the header) per tab name.
export type Columns = Record<string, Record<string, unknown[]>>
// answer: null = no answer; "0" is a real answer. The breakdown shows what made it, one line each:
// rows are the inputs (newest first, or best first for a superlative); tied lists every item sharing
// the top score, the named winner first, and is empty without a tie. See docs/decisions/0017.
export type Breakdown = { tied: string[]; rows: string[] }
export type Answer = { answer: string | null; breakdown: Breakdown }
// The picker lists categories in this order.
export const CATEGORIES = [
  'Interception',
  'Gear',
  'Progress',
  'Raids',
  'Modes',
  'Pulls',
  'Roster',
  'Overcore',
  'Database',
  'Spending',
] as const
export type Category = (typeof CATEGORIES)[number]

// A filter has no default. Options are listed by the fact or derived from the loaded columns; "any"
// is an ordinary option a fact lists where it makes sense. An option's value is its chip text; `say`
// gives its question text where that differs ('' drops the slot).
export type Filter = {
  id: string
  label: string
  options: string[] | ((cols: Columns) => string[])
  say?: (value: string) => string
  kind?: 'dateRange' // built by dateRange(); also takes a custom range outside its options
}
export type Values = Record<string, string>
export type Fact = {
  id: string
  category: Category // topical group; the picker chooses a category before a fact
  title: string
  question: string // {filterId} is filled with the chosen value
  filters?: Filter[]
  reads: { tab: Pick<TabSpec, 'spreadsheetId' | 'tab'>; columns: string[] }[]
  compute: (cols: Columns, values: Values, today: string) => Answer // today = game day, YYYY-MM-DD
}

// shortcut: tab files not yet on the breakdown return the bare answer; wrapped until every tab lands.
export type LegacyFact = Omit<Fact, 'compute'> & {
  compute: (cols: Columns, values: Values, today: string) => Answer | string | null
}
const legacy = (f: LegacyFact): Fact => ({
  ...f,
  compute: (cols, values, today) => {
    const r = f.compute(cols, values, today)
    return r !== null && typeof r === 'object'
      ? r
      : { answer: r, breakdown: { tied: [], rows: [] } }
  },
})

export const fillQuestion = (
  { question, filters }: Pick<Fact, 'question' | 'filters'>,
  values: Values,
) =>
  // A dropped slot takes the space before it along.
  question.replace(/( ?)\{(\w+)\}/g, (_, space, id) => {
    const value = values[id]
    const say = filters?.find((f) => f.id === id)?.say
    const text = value === undefined ? '…' : say ? say(value) : value
    return text && space + text
  })

// Mostly one file per tab; see format.ts and rules.ts for how a compute writes its answer.
export const FACTS: Fact[] = [
  ...ANOMALY_FACTS,
  ...SPECIAL_FACTS,
  ...GEAR_FACTS,
  ...FURNACE_FACTS,
  ...LEVEL_FACTS,
  ...PROFILE_FACTS,
  ...SOLO_RAID_FACTS,
  ...CAMPAIGN_FACTS,
  ...TOWER_FACTS,
  ...UNION_RAID_FACTS,
  ...SOCIAL_FACTS,
  ...EVENT_FACTS,
  ...ORDINARY_FACTS,
  ...MOLD_FACTS,
  ...EXCHANGE_FACTS,
  ...EXTRA_FACTS,
  ...PULL_FACTS,
  ...ACQUISITION_FACTS,
  ...DUPE_FACTS,
  ...OVERCORE_FACTS,
  ...ROSTER_FACTS,
  ...SPENDING_FACTS,
  ...COSTUME_FACTS,
].map(legacy)
