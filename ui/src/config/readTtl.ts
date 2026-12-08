// How long a cached read stays fresh, by tab (docs/decisions/0018). Tabs not listed get the default.
const HOUR = 60 * 60 * 1000

const SIX_HOURS = [
  'NikkeDatabase',
  'CostumeDatabase',
  'RosterLog',
  'Metadata',
  'Profile',
  'Anomaly',
  'Special',
  'Gear',
  'EquipCompare',
  'LevelLog',
  'SoloRaid',
  'Campaign',
  'Tower',
  'UnionRaid',
  'UnionRoster',
  'UnionSeason',
  'Furnace',
]
const ONE_HOUR = [
  'Social',
  'Event',
  'Ordinary',
  'Mold',
  'Exchange',
  'Extra',
  'Spending',
  'AllPulls',
  'AcquisitionLog',
  'DupeTracker',
  'Overcore',
]

const TTL = new Map<string, number>([
  ...SIX_HOURS.map((t) => [t, 6 * HOUR] as const),
  ...ONE_HOUR.map((t) => [t, HOUR] as const),
])

export const ttlOf = (tab: string): number => TTL.get(tab) ?? HOUR
