import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ACQUISITION_LOG_TAB,
  ALL_PULLS_TAB,
  EVENT_TAB,
  EXCHANGE_TAB,
  MOLD_TAB,
  ORDINARY_TAB,
  OVERCORE_TAB,
  ROSTER_LOG_TAB,
  SOCIAL_TAB,
  SOLO_RAID_TAB,
  SPECIAL_TAB,
  SPENDING_TAB,
  UNION_RAID_TAB,
  UNION_SEASON_TAB,
} from '@/config/sheets'
import { router } from '@/router'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { GROUPS } from '@/services/report'
import { ME } from '@/services/stats/unionRaidFacts'
import { sheetsApi, useSheetsApi } from '@/stores/authStore'
import { address, link, nav, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { away, failing, fillSheet, holding, nikkes, rows } from '@/testing/sheet'

// The 354th day of the year, and the 1,508th since launch.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T05:00:00Z') })
})
afterEach(() => void vi.useRealTimers())

const PULLS = [
  rows(SOCIAL_TAB, { date: '2026-12-01', pulls: 10, totalSsr: 1 }),
  rows(EVENT_TAB, { date: '2025-05-01', pulls: 30, totalSsr: 2 }),
  rows(ORDINARY_TAB),
  rows(MOLD_TAB),
]
const SPENDING = rows(
  SPENDING_TAB,
  {
    date: '2025-06-01',
    packageName: '30-day supply',
    type: 'Monthly Pass',
    priceIdr: 2662000,
    priceUsd: 266.2,
  },
  {
    date: '2026-11-01',
    packageName: 'Rapi Costume',
    type: 'Costume',
    priceIdr: 354000,
    priceUsd: 35.4,
  },
)
/** What the Roster section reads: Noah's first copy is from before the tracking. */
const ROSTER = [
  nikkes({ nikke: 'Rapi' }, { nikke: 'Noah' }),
  rows(
    ACQUISITION_LOG_TAB,
    { nikke: 'Rapi', firstCopy: '2026-02-01\nSocial' },
    { nikke: 'Noah', firstCopy: '?' },
  ),
  rows(ROSTER_LOG_TAB, { date: '2026-02-01', nameCode: 5001, nikke: 'Rapi', copies: 1 }),
  rows(ALL_PULLS_TAB),
  rows(OVERCORE_TAB),
  rows(EXCHANGE_TAB),
  rows(MOLD_TAB),
]
const UNION = [
  rows(SOLO_RAID_TAB),
  rows(UNION_RAID_TAB, {
    season: 40,
    day: 1,
    mode: 'Hard',
    level: 4,
    boss: 'Kraken',
    nickname: ME,
    damage: 5,
  }),
  rows(UNION_SEASON_TAB, { season: 40, startDate: '2026-06-01', mode: 'Hard', level: 4 }),
]
const SPECIAL = rows(
  SPECIAL_TAB,
  { date: '2025-03-01', boss: 'Kraken', t9: 1 },
  { date: '2026-03-01', boss: 'Kraken', t9: 1 },
  { date: '2026-03-02', boss: 'Kraken', modules: 1 },
  { date: '2026-03-03', boss: 'Harvester', empty: 1 },
)

const period = (app: App) => app.get<HTMLSelectElement>('main label select')
const notes = (app: App) => app.findAll('main section.note').map(text)
const note = (app: App, title: string) => notes(app).find((n) => n.startsWith(title))
const ready = (app: App) =>
  vi.waitFor(() => expect(app.find('main [role=status]').exists()).toBe(false))
async function openReport(path: string, ...tabs: Parameters<typeof fillSheet>) {
  const api = fillSheet(...tabs)
  const app = await openApp(path)
  await ready(app)
  return { api, app }
}
/** Counts what is read from the sheet from here on. */
function counted(api: SheetsApi) {
  const batchGetValues = vi.fn(api.batchGetValues)
  useSheetsApi({ ...api, batchGetValues })
  return batchGetValues
}

describe('the overview', () => {
  it('shows this year beside all time', async () => {
    fillSheet(...PULLS, SPENDING)
    const app = await openApp('/stats')
    expect(text(app.get('main [role=status]'))).toContain('Reading…')
    await ready(app)
    expect(period(app).element.value).toBe('2026')
    expect(notes(app)).toEqual([
      '🎰Pulls10all time 40',
      '🌟SSRs1all time 3',
      '🍀SSR rate10.00%all time 7.50%',
      '💸Daily costRp1,000 ($0.10)all time Rp2,000 ($0.20)',
    ])
  })

  it('shows another period without reading the sheet again', async () => {
    const { api, app } = await openReport('/stats', ...PULLS, SPENDING)
    expect(period(app).findAll('option').map(text)).toEqual([
      'All time',
      '2026',
      '2025',
      '2024',
      '2023',
      '2022',
    ])
    const reads = counted(api)
    await period(app).setValue('All time')
    await vi.waitFor(() =>
      expect(notes(app)).toEqual([
        '🎰Pulls40',
        '🌟SSRs3',
        '🍀SSR rate7.50%',
        '💸Daily costRp2,000 ($0.20)',
      ]),
    )
    await period(app).setValue('2023')
    await ready(app)
    expect(notes(app)).toEqual([])
    expect(text(app.get('section[aria-label=Overview]'))).toBe('🫙Nothing logged')
    await period(app).setValue('2025')
    await vi.waitFor(() => expect(notes(app)[0]).toBe('🎰Pulls30all time 40'))
    expect(reads).not.toHaveBeenCalled()
  })

  it('starts at the year of the game, not of the calendar', async () => {
    vi.setSystemTime(new Date('2026-12-31T19:00:00Z')) // 02:00 on 1 January in WIB
    const { app } = await openReport('/stats', ...PULLS, SPENDING)
    expect(period(app).element.value).toBe('2026')
    expect(text(period(app))).not.toContain('2027')
  })

  it('shows a dash for a figure that has no value', async () => {
    const { app } = await openReport('/stats', ...PULLS, rows(SPENDING_TAB))
    expect(notes(app)[3]).toBe('💸Daily cost—all time —')
  })

  it('shows the period picked while it was still reading', async () => {
    fillSheet(...PULLS, SPENDING)
    const app = await openApp('/stats')
    await period(app).setValue('2025')
    await ready(app)
    expect(notes(app)[0]).toBe('🎰Pulls30all time 40')
  })

  it('says that the sheet cannot be read, and tries again', async () => {
    const api = fillSheet(...PULLS, SPENDING)
    useSheetsApi({ ...api, batchGetValues: away })
    const app = await openApp('/stats')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toContain('Google is away.'))
    useSheetsApi(api)
    await press(app, 'Retry')
    expect(text(app.get('main [role=status]'))).toContain('Reading…')
    await says(app, 'all time 40')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })
})

describe('the sections', () => {
  it('open from the overview, in the period picked there', async () => {
    const { app } = await openReport('/stats', ...PULLS, SPENDING, SPECIAL)
    const links = nav(app, 'Sections').findAll('a')
    expect(links.map((a) => a.attributes('href'))).toEqual(GROUPS.map((g) => `#/stats/${g.id}`))
    await period(app).setValue('2025')
    await link(nav(app, 'Sections'), 'Special').trigger('click')
    await vi.waitFor(() => expect(address()).toBe('/stats/special'))
    await ready(app)
    expect(text(app.get('h2'))).toContain('Special')
    expect(period(app).element.value).toBe('2025')
    expect(note(app, 'Runs by boss')).toBe(
      'Runs by bossKraken1all time 3Harvester0all time 1Total1',
    )
    await period(app).setValue('2026')
    await vi.waitFor(() =>
      expect(note(app, 'Runs by boss')).toBe(
        'Runs by bossKraken2all time 3Harvester1all time 1Total3',
      ),
    )

    await link(app, '← Report').trigger('click')
    await vi.waitFor(() => expect(address()).toBe('/stats'))
    expect(period(app).element.value).toBe('2026')
    expect(notes(app)[0]).toBe('🎰Pulls10all time 40')
  })

  it('are read once, however often they are opened', async () => {
    const { api, app } = await openReport('/stats/special', ...PULLS, SPENDING, SPECIAL)
    await link(app, '← Report').trigger('click')
    await vi.waitFor(() => expect(notes(app)).toHaveLength(4))
    const reads = counted(api)
    await link(nav(app, 'Sections'), 'Special').trigger('click')
    await vi.waitFor(() => expect(note(app, 'Runs by boss')).toBeDefined())
    expect(reads).not.toHaveBeenCalled()
  })

  it('follow the address from one to the next', async () => {
    const { app } = await openReport('/stats/special', SPENDING, SPECIAL)
    await router.push('/stats/spending')
    await vi.waitFor(() => expect(text(app.get('h2'))).toContain('Spending'))
    await vi.waitFor(() => expect(note(app, 'Money by purchase type')).toBeDefined())
    expect(note(app, 'Runs by boss')).toBeUndefined()
  })

  it('show money with its total', async () => {
    const { app } = await openReport('/stats/spending', SPENDING)
    const money = note(app, 'Money by purchase type')!
    expect(money).toContain('CostumeRp354,000 ($35.40)all time Rp354,000 ($35.40)')
    expect(money).toContain('Monthly PassRp0 ($0.00)all time Rp2,662,000 ($266.20)')
    expect(money).toMatch(/TotalRp354,000 \(\$35\.40\)$/)
    // The dollars are the small print.
    expect(new Set(app.findAll('main small').map(text))).toContain('($35.40)')
    // A figure without a period says so.
    expect(note(app, 'Purchases')).toContain(
      'Priciest monthJun 2025, Rp2,662,000 ($266.20)all timeLongest restraint',
    )
  })

  it('show shares with their sum, and a remark of their own', async () => {
    const { app } = await openReport('/stats/roster', ...ROSTER)
    expect(note(app, 'First copies by source')).toBe(
      'First copies by sourceSocial1all time 1Untracked1all timeTotal2',
    )
    expect(note(app, 'SSRs owned')).toContain('SSRs owned1at start —Roster growth')
  })

  it('say which part has nothing logged', async () => {
    const { app } = await openReport('/stats/raids', ...UNION)
    expect(note(app, 'Solo raid: frames by tier')).toBe('Solo raid: frames by tierNothing logged')
    expect(note(app, 'Union raid: hard hits by level')).toBe(
      'Union raid: hard hits by levelLevel 41all time 1Total1',
    )
  })

  it('say when nothing at all is logged', async () => {
    const { app } = await openReport('/stats/special', SPECIAL)
    await period(app).setValue('2022')
    await ready(app)
    expect(notes(app)).toEqual([])
    expect(text(app.get('main'))).toMatch(/Nothing logged$/)
  })

  it('can fail on their own, and be tried again', async () => {
    const api = fillSheet(...PULLS, SPENDING, SPECIAL)
    useSheetsApi(failing(api, 'Special'))
    const app = await openApp('/stats/special')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toContain('Google is away.'))
    await link(app, '← Report').trigger('click')
    await vi.waitFor(() => expect(notes(app)).toHaveLength(4))
    expect(app.find('[role=alert]').exists()).toBe(false)
    useSheetsApi(api)
    await link(nav(app, 'Sections'), 'Special').trigger('click')
    await vi.waitFor(() => expect(note(app, 'Runs by boss')).toBeDefined())
  })

  it('do not include just any address', async () => {
    const { app } = await openReport('/stats/pets')
    expect(text(app.get('main'))).toBe('← ReportNo such section.')
    await link(app, '← Report').trigger('click')
    await vi.waitFor(() => expect(address()).toBe('/stats'))
  })
})

it('counts a save, a fix and a refresh on the next visit', async () => {
  const { app } = await openReport('/stats', ...PULLS, SPENDING)
  expect(note(app, '🎰Pulls')).toContain('Pulls10')
  // What a save in the app does: it writes, and the read cache forgets the tab.
  await sheetsApi.batchUpdateValues(SOCIAL_TAB.spreadsheetId, [
    { range: "'Social'!A3:C3", rows: [['2026-12-02', 5, 0]] },
  ])
  await router.push('/gacha/banners')
  await router.push('/stats')
  await ready(app)
  expect(note(app, '🎰Pulls')).toContain('Pulls15')
})

it('sees a header fixed in the sheet when it tries again', async () => {
  const { app } = await openReport('/stats/special', [
    { ...SPECIAL_TAB, headers: SPECIAL_TAB.headers.map((h) => (h === 'boss' ? 'Boss' : h)) },
    [],
  ])
  await says(app, 'has no header "boss"')
  fillSheet(SPECIAL)
  await press(app, 'Retry')
  await ready(app)
  expect(text(app.get('main'))).toContain('Kraken')
})

it('says that it reads when the period changes behind another read', async () => {
  const { api, app } = await openReport('/stats/special', SPECIAL, ...PULLS, SPENDING)
  const release = holding(api, 'Social')
  await router.push('/stats')
  await router.push('/stats/special')
  await period(app).setValue('2025')
  await vi.waitFor(() => expect(text(app.get('main [role=status]'))).toContain('Reading…'))
  release()
  await ready(app)
  expect(period(app).element.value).toBe('2025')
})
