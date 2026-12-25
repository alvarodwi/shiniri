// One entry per sheet tab a form writes to. `headers` is checked verbatim before every write.
export type TabSpec = { spreadsheetId: string; tab: string; headers: readonly string[] }

export const ANOMALY_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Anomaly',
  // column I holds the optional note and has no header
  headers: ['date', 'boss', 'stage', 'dropped', 'modules', 'class', 'manufacturer', 'dropType', ''],
}

// Read-only: finished history. An unheaded notes column sits to the right.
export const SPECIAL_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Special',
  headers: ['date', 'boss', 't9', 'modules', 't9Manu', 'empty'],
}

export const GEAR_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Gear',
  headers: ['date', 'source', 'class', 'manufacturer', 'slot'],
}

// Read-only here: a sheet formula builds it (docs/sheet-formulas.md). One row per piece kind.
export const EQUIP_COMPARE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'EquipCompare',
  headers: ['manufacturer', 'class', 'slot', 'haul', 'equipped', 'unused'],
}

// daysElapsed holds a formula the app writes per row; see services/level/levelRows.ts.
export const LEVEL_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'LevelLog',
  headers: ['synchroLevel', 'date', 'daysElapsed', 'notes'],
}

// Read-only here: the cli writes it (PROFILE_HEADERS in cli/src/shiniri_cli/watch/profile.py).
export const PROFILE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Profile',
  headers: [
    'date',
    'takenAt',
    'dailyDone',
    'level',
    'teamCombat',
    'nikkes',
    'costumes',
    'elysionNikkes',
    'missilisNikkes',
    'tetraNikkes',
    'pilgrimNikkes',
    'abnormalNikkes',
    'paidGems',
    'freeGems',
    'battleData',
    'credits',
    'coreDust',
    'recruitVouchers',
    'advRecruitVouchers',
    'silverMileage',
    'goldMileage',
    'easyCampaign',
    'normalCampaign',
    'hardCampaign',
    'tribeTower',
    'elysionTower',
    'missilisTower',
    'tetraTower',
    'pilgrimTower',
    'overclockCurrent',
    'overclockLatest',
    'synchroLevel',
    'synchroSlots',
    'outpostLevel',
    'recyclePersonal',
    'recycleAttacker',
    'recycleDefender',
    'recycleSupporter',
    'recycleElysion',
    'recycleMissilis',
    'recycleTetra',
    'recyclePilgrim',
    'recycleAbnormal',
    'memoirs',
    'callLogs',
    'bgm',
    'data',
  ],
}

// Read-only here: sheet formulas build it (base per-minute rates, no research bonus). Row 1 is a
// section title and the headers sit on row 2, so services/outpost finds them by the `level` cell.
export const OUTPOST_RATES_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Metadata',
  headers: ['level', 'credits_min', 'data_min', 'dust_min'],
}

// Read-only here: the named range LevelTable, Metadata!Y:AB, beside the rates. Row N is what it
// costs to go from synchro level N to N+1. The owner appends rows past 1000 by hand.
export const LEVEL_COST_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Metadata',
  headers: ['level', 'credit', 'battledata', 'coredust'],
}

export const SOLO_RAID_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'SoloRaid',
  headers: ['season', 'month', 'boss', 'weakness', 'damage', 'rank', 'notes'],
}

// Read-only here: the cli writes them (HEADERS in cli/src/shiniri_cli/sheets/clear.py).
const CLEAR_HEADERS = [
  'stageName',
  'date',
  'recommendedCp',
  'teamCp',
  'synchroLevel',
  'slot1',
  'slot2',
  'slot3',
  'slot4',
  'slot5',
]

export const CAMPAIGN_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Campaign',
  headers: ['stageId', 'mode', 'chapter', ...CLEAR_HEADERS],
}

export const TOWER_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Tower',
  headers: ['stageId', 'mode', 'floor', ...CLEAR_HEADERS],
}

// Read-only here: the cli writes both (HEADERS in cli/src/shiniri_cli/sheets/union.py).
export const UNION_RAID_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'UnionRaid',
  headers: [
    'season',
    'day',
    'mode',
    'level',
    'step',
    'boss',
    'bossElement',
    'memberId',
    'nickname',
    'damage',
    'finalHit',
    'slot1',
    'slot2',
    'slot3',
    'slot4',
    'slot5',
  ],
}

export const UNION_SEASON_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'UnionSeason',
  headers: [
    'season',
    'startDate',
    'endDate',
    'mode',
    'level',
    'bossesDown',
    'hpLeft',
    'damageDealt',
  ],
}

export const FURNACE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
  tab: 'Furnace',
  // no resultManufacturer: the result always has the target's
  headers: [
    'date',
    'target',
    'sacrifice1Class',
    'sacrifice1Manufacturer',
    'sacrifice1Slot',
    'sacrifice2Class',
    'sacrifice2Manufacturer',
    'sacrifice2Slot',
    'resultClass',
    'resultSlot',
  ],
}

// Read-only here: the cli writes it.
export const NIKKE_DATABASE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'NikkeDatabase',
  headers: [
    'nameCode',
    'nikke',
    'rarity',
    'manufacturer',
    'class',
    'burst',
    'element',
    'weapon',
    'resourceId',
    'releaseDate',
    'limited',
    'overspec',
  ],
}

// Read-only here: the cli writes it. The owner's own columns (priceUsd) sit to the right of these, outside
// the header check.
export const COSTUME_DATABASE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'CostumeDatabase',
  headers: [
    'costumeId',
    'nikke',
    'costumeName',
    'grade',
    'source',
    'image',
    'owned',
    'releaseDate',
  ],
}

// totalSsr is the count of the names in ssrDetails; see services/social/socialRows.ts.
export const SOCIAL_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Social',
  headers: ['date', 'pulls', 'totalSsr', 'ssrDetails', 'notes'],
}

// pulls is tickets + gems / 300 and totalSsr is the count of ssrDetails; see services/event/eventRows.ts.
export const EVENT_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Event',
  headers: [
    'date',
    'rateUpName',
    'rateUpType',
    'gems',
    'tickets',
    'pulls',
    'totalSsr',
    'ssrDetails',
    'notes',
  ],
}

// pulls is tickets + gems / 300 and totalSsr is the count of ssrDetails; see services/ordinary/ordinaryRows.ts.
export const ORDINARY_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Ordinary',
  headers: ['date', 'gems', 'tickets', 'pulls', 'totalSsr', 'ssrDetails', 'notes'],
}

// totalSsr is the count of ssrDetails; see services/molds/moldRows.ts.
export const MOLD_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Mold',
  headers: ['date', 'moldType', 'pulls', 'totalSsr', 'ssrDetails', 'notes'],
}

// One row per copy; see services/exchange/exchangeRows.ts.
export const EXCHANGE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Exchange',
  headers: ['date', 'nikke', 'source', 'notes'],
}

// totalSsr is the count of ssrDetails; see services/other/otherRows.ts.
export const EXTRA_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Extra',
  headers: [
    'date',
    'source',
    'sourceDetail',
    'rateUpName',
    'gems',
    'pulls',
    'totalSsr',
    'ssrDetails',
    'notes',
  ],
}

// One row per purchase; prices are numbers the sheet formats as currency. See services/spending.
export const SPENDING_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Spending',
  headers: ['date', 'packageName', 'type', 'priceIdr', 'priceUsd', 'platform', 'notes'],
}

// Every save appends one row here, in the same write as its data.
export const AUDIT_HEADERS = ['savedAt', 'form', 'ranges', 'rows'] as const

export type Spreadsheet = { name: string; audit: TabSpec }

export const SPREADSHEETS: Spreadsheet[] = [
  {
    name: 'Journal',
    audit: {
      spreadsheetId: import.meta.env.VITE_JOURNAL_SHEET_ID,
      tab: 'AuditLog',
      headers: AUDIT_HEADERS,
    },
  },
  {
    name: 'Gacha',
    audit: {
      spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
      tab: 'AuditLog',
      headers: AUDIT_HEADERS,
    },
  },
]

// Read-only here: sheet formulas fill copy and isOvercore.
export const ALL_PULLS_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'AllPulls',
  headers: ['date', 'nikke', 'source', 'spook', 'copy', 'isOvercore'],
}

// Read-only here: the cli writes it.
export const ROSTER_LOG_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'RosterLog',
  headers: ['date', 'nameCode', 'nikke', 'copies'],
}

// Read-only here: a sheet formula builds it.
export const DUPE_TRACKER_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'DupeTracker',
  headers: ['nikke', 'copies', 'expected', 'unused'],
}

// Read-only here: a sheet formula builds it. Row 2 numbers the copy slots (firstCopy to c7).
export const ACQUISITION_LOG_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'AcquisitionLog',
  headers: [
    'nikke',
    'confidence',
    'releaseDate',
    'firstCopy',
    'lb1',
    'lb2',
    'lb3',
    'c1',
    'c2',
    'c3',
    'c4',
    'c5',
    'c6',
    'c7',
    'totalCopies',
    'untracked',
    'tracked',
  ],
}

// One row per Nikke copy past C7; notes stays blank, the owner fills it by hand.
export const OVERCORE_TAB: TabSpec = {
  spreadsheetId: import.meta.env.VITE_GACHA_SHEET_ID,
  tab: 'Overcore',
  headers: ['date', 'source', 'nikke', 'manufacturer', 'notes'],
}
