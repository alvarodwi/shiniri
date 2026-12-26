import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MOLD_TAB, PROFILE_TAB } from '@/config/sheets'
import { useSheetsApi } from '@/stores/authStore'
import { button, field, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { comeBack } from '@/testing/browser'
import { away, fillSheet, holding, rows } from '@/testing/sheet'
import type { Cell } from '@/types/sheet'

// A Sunday, when every manufacturer tower is open.
const TODAY = '2026-12-20'
const at = (day: string) => vi.setSystemTime(new Date(`${day}T12:00:00Z`))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  at(TODAY)
})
afterEach(() => void vi.useRealTimers())

const floors = (elysion: Cell, missilis: Cell, tetra: Cell, pilgrim: Cell) => ({
  elysionTower: elysion,
  missilisTower: missilis,
  tetraTower: tetra,
  pilgrimTower: pilgrim,
})
const FLOORS = floors(1300, 1300, 1545, 1550)
const NOW = { date: TODAY, normalCampaign: '50-36', tribeTower: 1320, ...FLOORS }

/** Shards count from 2 December 2026: 104 for a normal mold (Pilgrim 149) and 10 for a Perfect one (Pilgrim 20). */
const seed = (
  now: Record<string, Cell> = NOW,
  start = FLOORS,
  molds: Record<string, Cell>[] = [],
) => fillSheet(rows(PROFILE_TAB, { date: '2026-12-02', ...start }, now), rows(MOLD_TAB, ...molds))

const openedOfEach = (pulls: number) =>
  ['Elysion', 'Missilis', 'Tetra', 'Pilgrim'].map((m) => ({
    date: '2026-12-05',
    moldType: `${m} Mold`,
    pulls,
  }))

async function open() {
  const app = await openApp('/journal/modes')
  await vi.waitFor(() => expect(text(app)).not.toContain('Reading the sheet…'))
  return app
}
async function openSim() {
  const app = await open()
  await press(app, 'Tower Sim')
  return app
}

const towers = (app: App) => app.findAll('section[aria-labelledby=towers] li').map(text)
const heading = (app: App) => text(app.get('#sim'))
/** What the simulator says per tower: its name, then what it says for Normal and for Perfect. */
const results = (app: App) =>
  app
    .findAll('ul[aria-label="When each tower gives them"] > li')
    .map((li) => [
      text(li.get('p')),
      ...li.findAll('dl > div').map((d) => d.findAll('dd').map(text).join(', ')),
    ])
const wanted = (app: App) => app.get('section[aria-label="Molds wanted"]')

describe('Progress', () => {
  it('shows how far the campaign and the towers are', async () => {
    seed({ ...NOW, hardCampaign: '12-8', tetraTower: 1085, pilgrimTower: 1560 })
    const app = await open()
    expect(app.findAll('section[aria-labelledby=campaign] dl > div').map(text)).toEqual([
      'normal50 –36',
      'hard12 –8',
    ])
    expect(towers(app)).toEqual([
      'Tribe tower 1320 / 1650330 to go 🏰80%',
      'Elysion tower 1300 / 1550250 to go 84%',
      'Missilis tower 1300 / 1550250 to go 84%',
      'Tetra tower 1085 / 1550465 to go 70%',
      'Pilgrim tower 1560 / 1550 Cleared 100%',
    ])
    expect(text(app)).not.toContain('Floors last pooled')
  })

  it('says 100% only for a tower that is cleared', async () => {
    seed({ ...NOW, tribeTower: 1649 })
    const app = await open()
    expect(towers(app)).toMatchObject([
      expect.stringContaining('1 to go 🏰99%'),
      expect.anything(),
      expect.anything(),
      expect.stringContaining('5 to go 99%'),
      expect.stringContaining('Cleared 100%'),
    ])
  })

  it('has no floor for a tower that Profile never held', async () => {
    seed({ date: TODAY, tribeTower: '' }, floors('', '', '', ''))
    const app = await open()
    expect(towers(app)[0]).toBe('Tribe tower No data')
    expect(app.findAll('section[aria-labelledby=campaign] dl > div').map(text)).toEqual([
      'normalNo data',
      'hardNo data',
    ])
  })
})

describe('the Tower Sim', () => {
  it('says when each tower gives the molds wanted', async () => {
    seed()
    const app = await openSim()
    expect(heading(app)).toBe('When each tower gives 1 mold')
    expect(results(app)).toEqual([
      ['Elysion from floor 1300', 'Held', '23 Apr 2027 (soonest), floor 1460, in 124 days'],
      ['Missilis from floor 1300', 'Held', '24 Apr 2027, floor 1460, in 125 days'],
      ['Tetra from floor 1545', 'Held', 'Out of reach, none left'],
      ['Pilgrim from floor 1550', 'Held', 'Out of reach, none left'],
    ])
    expect(text(app)).toContain(
      '33 floors a week with every open day cleared, 3 a day: +9 on Elysion, Missilis, Tetra · +6 on Pilgrim',
    )

    await press(app, 'One mold more')
    await press(app, 'One mold more')
    expect(heading(app)).toBe('When each tower gives 3 molds')
    expect(text(wanted(app))).toContain('3molds · 150 shards')
    expect(text(app)).toContain('No tower reaches 3 molds in Perfect.')
    expect(results(app)).toEqual([
      [
        'Elysion from floor 1300',
        '8 Jan 2027 (soonest), floor 1326, in 19 days',
        'Out of reach, max 1 mold',
      ],
      [
        'Missilis from floor 1300',
        '9 Jan 2027, floor 1326, in 20 days',
        'Out of reach, max 1 mold',
      ],
      ['Tetra from floor 1545', 'Out of reach, max 2 molds', 'Out of reach, none left'],
      ['Pilgrim from floor 1550', 'Out of reach, max 2 molds', 'Out of reach, none left'],
    ])
  })

  it('takes the molds wanted by step, slider or shortcut, up to what a tower can give', async () => {
    seed()
    const app = await openSim()
    const fewer = button(app, 'One mold fewer')
    const more = button(app, 'One mold more')
    expect(fewer.element.disabled).toBe(true)
    expect(wanted(app).findAll('[role=group] button').map(text)).toEqual(['1', '5', '10', 'All 11'])

    await press(group(app, 'Quick amounts'), 'All 11')
    expect(more.element.disabled).toBe(true)
    expect(results(app)[0][1]).toBe('2 Jul 2027 (soonest), floor 1550, in 194 days')
    await fewer.trigger('click')
    expect(text(wanted(app).get('output'))).toBe('10')
    expect(text(group(app, 'Quick amounts').get('[aria-pressed=true]'))).toBe('10')

    const slider = field(app, 'Molds wanted')
    expect(slider.attributes('max')).toBe('11')
    await slider.setValue('5')
    expect(heading(app)).toBe('When each tower gives 5 molds')
    expect(slider.attributes('aria-valuetext')).toBe('5 molds, 250 shards')
    await slider.setValue('1')
    expect(slider.attributes('aria-valuetext')).toBe('1 mold, 50 shards')
  })

  it('counts the molds already opened, and a floor cleared today or tomorrow', async () => {
    // Floors 1301 to 1325 gave 45 shards and two molds cost 100, so one shard is missing.
    const climbed = { date: TODAY, ...FLOORS, elysionTower: 1325 }
    const opened = { date: '2026-12-05', pulls: 2 }
    seed({ ...climbed, missilisTower: 1325 }, FLOORS, [
      { ...opened, moldType: 'Elysion Mold' },
      { ...opened, moldType: 'Missilis Mold' },
    ])
    const app = await openSim()
    // Both on the same day, so neither is the soonest.
    expect(results(app)[0][1]).toBe('20 Dec 2026, floor 1326, today')
    expect(results(app)[1][1]).toBe('20 Dec 2026, floor 1326, today')
    app.unmount()

    // Closed on Monday; Elysion opens on Tuesday, Missilis on Wednesday.
    at('2026-12-21')
    expect(results(await openSim())[0][1]).toBe('22 Dec 2026 (soonest), floor 1326, in 1 day')
  })

  it('offers no more molds than a tower can give', async () => {
    const near = floors(1545, 1545, 1545, 1550)
    seed({ date: TODAY, ...near }, near)
    const app = await openSim()
    expect(group(app, 'Quick amounts').findAll('button').map(text)).toEqual(['1', '2'])
  })

  it('says so when no tower gives another mold', async () => {
    const top = floors(1550, 1550, 1550, 1550)
    seed({ date: TODAY, ...top }, top, openedOfEach(2))
    const app = await openSim()
    expect(heading(app)).toBe('When each tower gives 1 mold')
    expect(text(app)).toContain('No tower reaches 1 mold.')
    for (const [, ...kinds] of results(app))
      expect(kinds).toEqual(['Out of reach, none left', 'Out of reach, none left'])
    expect(app.find('section[aria-label="Molds wanted"]').exists()).toBe(false)
  })

  it('says so when only Perfect molds are left', async () => {
    const now = floors(1545, 1545, 1545, 1545)
    seed({ date: TODAY, ...now }, floors(1000, 1000, 1000, 1000), openedOfEach(22))
    const app = await openSim()
    expect(text(app)).toContain('No tower reaches 1 mold in Normal.')
    expect(results(app)[0].slice(1)).toEqual(['Out of reach, none left', 'Held'])
  })

  it('has no answer without floors', async () => {
    seed({ date: TODAY }, floors('', '', '', ''))
    const app = await openSim()
    expect(results(app)[0]).toEqual(['Elysion', '—, No data', '—, No data'])
    expect(app.find('section[aria-label="Molds wanted"]').exists()).toBe(false)
  })

  it('has no answer for the one tower without a floor to start from', async () => {
    seed(NOW, floors('', 1300, 1545, 1550))
    const app = await openSim()
    expect(results(app)[0]).toEqual(['Elysion from floor 1300', '—, No data', '—, No data'])
    expect(results(app)[1][1]).toBe('Held')
  })

  it('counts from the new day when it stays open past the reset', async () => {
    seed(NOW, FLOORS, openedOfEach(2))
    const app = await openSim()
    expect(results(app)[0][1]).toBe('8 Jan 2027 (soonest), floor 1326, in 19 days')
    at('2026-12-21')
    await comeBack()
    expect(results(app)[0][1]).toBe('10 Jan 2027, floor 1326, in 20 days')
  })

  it('keeps the molds wanted while Progress is open', async () => {
    seed()
    const app = await openSim()
    await press(group(app, 'Quick amounts'), '5')
    await press(app, 'Progress')
    expect(towers(app)).toHaveLength(5)
    await press(app, 'Tower Sim')
    expect(heading(app)).toBe('When each tower gives 5 molds')
  })
})

it('counts a mold opened since when it reads again', async () => {
  const api = seed({ ...NOW, date: '2026-12-18' })
  const app = await openSim()
  expect(results(app)[0][1]).toBe('Held')
  await api.batchUpdateValues(MOLD_TAB.spreadsheetId, [
    { range: "'Mold'!A2:C2", rows: [['2026-12-19', 'Elysion Mold', 2]] },
  ])
  await press(app, 'Refresh')
  // 46 of 50 shards are missing.
  await vi.waitFor(() => expect(results(app)[0][1]).toContain('floor 1326'))
})

it('lowers the pick to what is left when it reads again', async () => {
  const api = seed({ ...NOW, date: '2026-12-18' })
  const app = await openSim()
  await press(group(app, 'Quick amounts'), 'All 11')
  await api.batchUpdateValues(MOLD_TAB.spreadsheetId, [
    {
      range: "'Mold'!A2:C3",
      rows: [
        ['2026-12-19', 'Elysion Mold', 10],
        ['2026-12-19', 'Missilis Mold', 10],
      ],
    },
  ])
  await press(app, 'Refresh')
  await vi.waitFor(() => expect(heading(app)).toBe('When each tower gives 2 molds'))
  await press(app, 'One mold fewer')
  expect(heading(app)).toBe('When each tower gives 1 mold')
})

it('says when a Refresh fails', async () => {
  const api = seed({ ...NOW, date: '2026-12-18' })
  const app = await open()
  useSheetsApi({ ...api, getValues: away, batchGetValues: away })
  await press(app, 'Refresh')
  await says(app, "Couldn't read the sheet: Google is away.")
  useSheetsApi(api)
  await press(app, 'Try again')
  await vi.waitFor(() => expect(towers(app)).toHaveLength(5))
})

it.each(['Progress', 'Tower Sim'])(
  'says on %s that the floors are old, and reads again',
  async (view) => {
    const api = seed({ ...NOW, date: '2026-12-18' })
    const app = await open()
    await press(app, view)
    expect(text(app)).toContain('Floors last pooled on 18 Dec 2026.')

    // A is the date, Z the floor of the Elysion tower.
    await api.batchUpdateValues(PROFILE_TAB.spreadsheetId, [
      { range: "'Profile'!A4:A4", rows: [[TODAY]] },
      { range: "'Profile'!Z4:Z4", rows: [[1303]] },
    ])
    const finish = holding(api)
    await press(app, 'Refresh')
    await vi.waitFor(() => expect(button(app, 'Reading…').element.disabled).toBe(true))
    finish()
    await vi.waitFor(() => expect(text(app)).not.toContain('Floors last pooled'))
    expect(text(app)).toContain(view === 'Progress' ? 'Elysion tower 1303' : 'from floor 1303')
  },
)

it('says when the sheet cannot be read, and tries again', async () => {
  const api = seed()
  useSheetsApi({ ...api, getValues: away, batchGetValues: away })
  const app = await openApp('/journal/modes')
  await says(app, 'Reading the sheet…')
  await says(app, "Couldn't read the sheet: Google is away.")

  const finish = holding(api)
  await press(app, 'Try again')
  await vi.waitFor(() => expect(button(app, 'Reading…').element.disabled).toBe(true))
  finish()
  await vi.waitFor(() => expect(towers(app)).toHaveLength(5))
  expect(text(app)).not.toContain('Google is away.')
})
