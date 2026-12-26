import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SOLO_RAID_TAB, SPREADSHEETS, UNION_RAID_TAB, UNION_SEASON_TAB } from '@/config/sheets'
import { router } from '@/router'
import { ME } from '@/services/stats/unionRaidFacts'
import { readCache, useSheetsApi } from '@/stores/authStore'
import {
  address,
  button,
  canSave,
  field,
  group,
  openApp,
  press,
  saveButton,
  says,
  text,
} from '@/testing/app'
import type { App } from '@/testing/app'
import { asked, serve } from '@/testing/server'
import { away, failing, fillSheet, logged, nikkes, rows } from '@/testing/sheet'
import type { Cell } from '@/types/sheet'

const TODAY = '2026-12-20'
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) }))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Journal')!.audit

type Row = Record<string, Cell>
const solo = (season: number, month: string, boss: string, weakness: string, more: Row): Row => ({
  season,
  month,
  boss,
  weakness,
  ...more,
})
const SOLO = [
  solo(34, '2025-11-05', 'Mother Whale', 'Water', { damage: 9_000_000, rank: '12.50%' }),
  solo(35, '2026-10-01', 'Gravedigger', 'Fire', {
    damage: 10_000_000,
    rank: '#40',
    notes: 'close one',
  }),
  solo(36, '2026-11-10', 'Mother Whale', 'Water', { damage: 12_500_000 }),
]

const hit = (
  [season, day, mode, step]: [number, number, string, number],
  [boss, bossElement]: [string, string],
  nickname: string,
  damage: number,
  more: Row = {},
): Row => ({
  season,
  day,
  mode,
  level: 3,
  step,
  boss,
  bossElement,
  memberId: `id-${nickname}`,
  nickname,
  damage,
  finalHit: false,
  ...more,
})
const KRAKEN: [string, string] = ['Kraken', 'Fire']
const MODERNIA: [string, string] = ['Modernia', 'Electronic']
const HITS = [
  hit([40, 2, 'hard', 1], KRAKEN, 'Lumi', 9_060_000),
  hit([40, 2, 'hard', 1], KRAKEN, ME, 940_000),
  hit([41, 1, 'normal', 1], KRAKEN, 'Lumi', 500_000),
  hit([41, 2, 'hard', 1], KRAKEN, ME, 2_000_000, { slot1: 'Rapi', slot2: 'Ghost' }),
  hit([41, 2, 'hard', 1], KRAKEN, 'Lumi', 5_000_000, { finalHit: true }),
  hit([41, 2, 'hard', 2], MODERNIA, ME, 1_000_000, {
    finalHit: true,
    slot1: 'Rapi',
    slot2: 'Anis',
  }),
]
const SEASONS: Row[] = [
  {
    season: 40,
    startDate: '2026-11-05',
    endDate: '2026-11-11',
    mode: 'hard',
    level: 4,
    bossesDown: 5,
    hpLeft: 100,
    damageDealt: 5000,
  },
  {
    season: 41,
    startDate: '2026-12-05',
    endDate: '2026-12-11',
    mode: 'hard',
    level: 3,
    bossesDown: 1,
    hpLeft: 1_234_567,
  },
]

type Seed = { solo?: Row[]; hits?: Row[]; seasons?: Row[] }
const seed = ({ solo = SOLO, hits = HITS, seasons = SEASONS }: Seed = {}) =>
  fillSheet(
    rows(SOLO_RAID_TAB, ...solo),
    rows(UNION_RAID_TAB, ...hits),
    rows(UNION_SEASON_TAB, ...seasons),
    nikkes({ nikke: 'Rapi' }, { nikke: 'Anis' }),
  )

const settled = (app: App) =>
  vi.waitFor(() => expect(text(app)).not.toContain('Reading the sheet…'))
async function open(view?: 'solo' | 'rush' | 'union') {
  const app = await openApp(`/journal/raid${view ? `?view=${view}` : ''}`)
  await settled(app)
  return app
}
async function turnTo(app: App, tab: string) {
  await press(app, tab)
  await settled(app)
}

const selected = (app: App) => text(app.get('[role=tab][aria-selected=true]'))
const alerts = (app: App) => app.findAll('main [role=alert]').map(text)
const buttons = (app: App) => app.findAll('main button').map(text)
const note = (app: App, name: string) => app.get(`section[aria-label="${name}"]`)
const stepper = (app: App, name = 'Season') => text(group(app, name))
const picked = (app: App, name: string) => text(group(app, name).get('[aria-pressed=true]'))

/** Everything a season needs before it can be saved. */
async function fill(app: App) {
  await field(app, 'Boss').setValue('Kraken')
  await press(group(app, 'Weakness'), 'Water')
  await field(app, 'Total damage').setValue('13.000.000')
}

describe('the tabs', () => {
  it('open on Union first, then on the last one used', async () => {
    seed()
    const app = await open()
    expect(selected(app)).toBe('Union')
    expect(app.get('[role=tabpanel]').attributes('aria-labelledby')).toBe('raid-tab-union')
    await turnTo(app, 'Rush')
    expect(selected(app)).toBe('Rush')
    app.unmount()
    expect(selected(await open())).toBe('Rush')
  })

  it('open Solo once from an old bookmark, and leave the address clean', async () => {
    seed()
    const app = await openApp('/solo-raid')
    await settled(app)
    expect(selected(app)).toBe('Solo')
    await vi.waitFor(() => expect(address()).toBe('/journal/raid'))
    app.unmount()
    // From here on it is a tab like any other.
    const again = await open()
    expect(selected(again)).toBe('Solo')
    await turnTo(again, 'Union')
    again.unmount()
    expect(selected(await open())).toBe('Union')
  })

  it('sit under a heading of their own', async () => {
    seed()
    expect(text((await open()).get('main h2'))).toBe('Raid')
  })

  it('open Solo from an old bookmark while Raid is on screen', async () => {
    seed()
    const app = await open('union')
    await vi.waitFor(() => expect(address()).toBe('/journal/raid'))
    await router.push('/solo-raid')
    await vi.waitFor(() => expect(selected(app)).toBe('Solo'))
    await vi.waitFor(() => expect(address()).toBe('/journal/raid'))

    // A changed form still asks, and the address is clean either way.
    await settled(app)
    vi.stubGlobal('confirm', () => false)
    await field(app, 'Boss').setValue('Kraken')
    await router.push('/journal/raid?view=union')
    await vi.waitFor(() => expect(address()).toBe('/journal/raid'))
    expect(selected(app)).toBe('Solo')
    expect(field(app, 'Boss').element.value).toBe('Kraken')
  })

  it('ask before a changed Solo form is thrown away', async () => {
    seed()
    // happy-dom has no confirm to spy on.
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    const app = await open('solo')
    await field(app, 'Boss').setValue('Kraken')
    await press(app, 'Solo')
    expect(confirm).not.toHaveBeenCalled()

    await press(app, 'Union')
    expect(confirm).toHaveBeenCalledExactlyOnceWith('Discard the unsaved entry?')
    expect(selected(app)).toBe('Solo')
    expect(field(app, 'Boss').element.value).toBe('Kraken')

    confirm.mockReturnValue(true)
    await turnTo(app, 'Union')
    expect(selected(app)).toBe('Union')
    await turnTo(app, 'Solo')
    expect(field(app, 'Boss').element.value).toBe('')
    expect(stepper(app)).toContain('Season 37')

    // Nothing is left to ask about, and the rank type alone is no input.
    await press(group(app, 'Rank type'), 'Place')
    await turnTo(app, 'Union')
    expect(selected(app)).toBe('Union')
    expect(confirm).toHaveBeenCalledTimes(2)
  })
})

it.each(['solo', 'rush', 'union'] as const)('%s says that it reads the sheet', async (view) => {
  seed()
  const app = await openApp(`/journal/raid?view=${view}`)
  expect(text(app)).toContain('Reading the sheet…')
  expect(app.find('[aria-label="Previous season"], [aria-label="Previous year"]').exists()).toBe(
    false,
  )
  await settled(app)
})

describe('Solo', () => {
  it('saves the next season, and moves on to the one after', async () => {
    const api = seed()
    const app = await open('solo')
    expect(stepper(app)).toBe('Season 37new · not logged yet')
    expect(button(app, 'Next season').element.disabled).toBe(true)
    expect(field(app, 'Attempt date').element.value).toBe(TODAY)
    expect(app.findAll('datalist option').map((o) => o.attributes('value'))).toEqual([
      'Mother Whale',
      'Gravedigger',
    ])
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Fill in the rest of the form to save.')

    await fill(app)
    // The echo shows how the digits were read.
    expect(text(app.get(`#${field(app, 'Total damage').attributes('aria-describedby')}`))).toBe(
      '13,000,000',
    )
    // The rank is known only once the season ends, but a wrong one is refused.
    expect(canSave(app)).toBe(true)
    await field(app, 'Rank').setValue('0')
    expect(canSave(app)).toBe(false)
    await field(app, 'Rank').setValue('3,5')
    await field(app, 'Notes').setValue('=bad luck')
    // A look at an earlier season loses nothing.
    await press(app, 'Previous season')
    await press(app, 'Next season')
    await saveButton(app).trigger('click')
    await says(app, "Saved to 'SoloRaid'!A5:G5.")

    expect((await logged(api, SOLO_RAID_TAB)).slice(3)).toEqual([
      ['37', TODAY, 'Kraken', 'Water', '13000000', '3.50%', '=bad luck'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'SoloRaid', "'SoloRaid'!A5:G5", '1'],
    ])

    expect(stepper(app)).toBe('Season 38new · not logged yet')
    expect(field(app, 'Boss').element.value).toBe('')
    expect(field(app, 'Total damage').element.value).toBe('')
    expect(canSave(app)).toBe(false)
    await press(app, 'Previous season')
    expect(stepper(app)).toBe('Season 37Dec 2026')
    expect(text(note(app, 'Logged season'))).toContain('+500,000 on season 36')
  })

  it('takes a placement for a rank, and keeps the type for the next season', async () => {
    const api = seed()
    const app = await open('solo')
    await fill(app)
    expect(field(app, 'Rank').attributes()).toMatchObject({
      placeholder: 'e.g. 3.50, or empty till season ends',
      inputmode: 'decimal',
    })
    await press(group(app, 'Rank type'), 'Place')
    expect(field(app, 'Rank').attributes('inputmode')).toBe('numeric')
    expect(field(app, 'Rank').attributes('placeholder')).toContain('empty till season ends')
    await field(app, 'Rank').setValue('12')
    await field(app, 'Attempt date').setValue('2026-12-18')
    await saveButton(app).trigger('click')
    await says(app, 'Saved to')
    expect((await logged(api, SOLO_RAID_TAB)).at(-1)).toEqual([
      '37',
      '2026-12-18',
      'Kraken',
      'Water',
      '13000000',
      '#12',
    ])
    expect(picked(app, 'Rank type')).toBe('Place')
  })

  it('shows the seasons logged, with nothing to save', async () => {
    seed()
    const app = await open('solo')
    await press(app, 'Previous season')
    expect(stepper(app)).toBe('Season 36Nov 2026')
    const record = () => text(note(app, 'Logged season'))
    expect(record()).toContain('Mother Whale')
    expect(record()).toContain('12,500,000')
    expect(record()).toContain('+3,500,000 on season 34')
    expect(record()).toContain('Rank—')
    expect(record()).toContain('Weak toWater')
    expect(app.get('section a').attributes('href')).toContain('docs.google.com/spreadsheets')
    expect(app.find('.btn-save').exists()).toBe(false)
    expect(app.find('main input').exists()).toBe(false)

    await press(app, 'Previous season')
    expect(record()).toContain('#40')
    expect(record()).toContain('close one')
    expect(record()).not.toContain('on season')
    expect(app.find('section a').exists()).toBe(false)
    await press(app, 'Previous season')
    expect(record()).toContain('12.50%')
    expect(button(app, 'Previous season').element.disabled).toBe(true)

    for (let i = 0; i < 3; i++) await press(app, 'Next season')
    expect(stepper(app)).toBe('Season 37new · not logged yet')
    expect(app.find('.btn-save').exists()).toBe(true)
  })

  it('shows what it can of a season typed by hand', async () => {
    seed({
      solo: [
        solo(1, '2026-01-01', 'Kraken', 'Water', { damage: 5_000_000, rank: '#1' }),
        solo(2, 'soon', 'Kraken', 'Water', { damage: 4_000_000, rank: '#1' }),
        solo(3, '2026-03-01', 'Kraken', 'Ice', { damage: 'lots', rank: 'good' }),
        solo(4, '2026-04-01', 'Kraken', '', { damage: 1, rank: '#1' }),
      ],
    })
    const app = await open('solo')
    const record = () => text(note(app, 'Logged season'))
    await press(app, 'Previous season')
    expect(record()).not.toContain('Weak to')
    await press(app, 'Previous season')
    expect(record()).toContain('Damage—')
    expect(record()).toContain('Rank—')
    expect(record()).toContain('Weak toIce')
    expect(note(app, 'Logged season').find('img').exists()).toBe(false)
    await press(app, 'Previous season')
    expect(stepper(app)).toBe('Season 2no month')
    expect(record()).toContain('−1,000,000 on season 1')
  })

  it('fills in the weakness of a boss it knows, but not over a picked one', async () => {
    seed()
    const app = await open('solo')
    const weakness = () => group(app, 'Weakness').find('[aria-pressed=true]')
    await field(app, 'Boss').setValue('Krak')
    expect(weakness().exists()).toBe(false)
    await field(app, 'Boss').setValue(' MOTHER whale')
    expect(weakness().attributes('aria-label')).toBe('Water')
    await field(app, 'Boss').setValue('Gravedigger')
    expect(weakness().attributes('aria-label')).toBe('Water')
    app.unmount()

    // The latest season knows best.
    seed({ solo: [...SOLO, solo(37, '2026-12-01', 'Mother Whale', 'Iron', { damage: 1 })] })
    const later = await open('solo')
    await field(later, 'Boss').setValue('Mother Whale')
    expect(group(later, 'Weakness').get('[aria-pressed=true]').attributes('aria-label')).toBe(
      'Iron',
    )
  })

  it('shows the art of the boss, or its initial', async () => {
    seed()
    serve('/bosses.json', { 'Mother Whale': { Iron: 'whale_iron', Fire: 'whale_fire' } })
    const app = await open('solo')
    const art = () => note(app, 'Boss').get('.boss')
    const image = () => art().find('img')
    await field(app, 'Boss').setValue(' Kraken')
    expect(text(art())).toBe('K')

    await field(app, 'Boss').setValue('Mother Whale')
    await vi.waitFor(() => expect(image().attributes('src')).toContain('whale_fire'))
    await image().trigger('error')
    expect(image().exists()).toBe(false)
    expect(text(art())).toBe('M')
    // Another image gets its own try.
    await press(group(app, 'Weakness'), 'Wind')
    expect(image().attributes('src')).toContain('whale_iron')

    await press(app, 'Previous season')
    expect(note(app, 'Logged season').get('.boss img').attributes('src')).toContain('whale_fire')
    expect(asked('/bosses.json')).toBe(1)
  })

  it('keeps the form when a save fails, and saves it on the next try', async () => {
    const api = seed()
    const app = await open('solo')
    await fill(app)
    useSheetsApi({ ...api, batchUpdateValues: away })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    expect(text(saveButton(app))).toBe('Try again: Save season')
    expect(field(app, 'Boss').element.value).toBe('Kraken')
    expect(await logged(api, SOLO_RAID_TAB)).toHaveLength(3)
    expect(await logged(api, AUDIT_TAB)).toEqual([])
    // The word of it stays in sight on a logged season.
    await press(app, 'Previous season')
    expect(alerts(app)).toEqual(['Google is away.'])
    await press(app, 'Next season')
    expect(alerts(app)).toEqual(['Google is away.'])

    useSheetsApi(api)
    await saveButton(app).trigger('click')
    await says(app, 'Saved to')
    expect(alerts(app)).toEqual([])
    expect(await logged(api, SOLO_RAID_TAB)).toHaveLength(4)
    expect(await logged(api, AUDIT_TAB)).toHaveLength(1)

    // The receipt of one save never stands beside the failure of the next.
    await fill(app)
    useSheetsApi({ ...api, batchUpdateValues: away })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    expect(text(app)).not.toContain('Saved to')
  })

  it('refuses a season logged elsewhere since', async () => {
    const api = seed()
    const app = await open('solo')
    await fill(app)
    const other = seed({
      solo: [...SOLO, solo(37, TODAY, 'Kraken', 'Water', { damage: 1, rank: '' })],
    })
    await saveButton(app).trigger('click')
    await says(app, 'Season 37 is already logged.')
    expect(await logged(other, SOLO_RAID_TAB)).toHaveLength(4)
    expect(await logged(other, AUDIT_TAB)).toEqual([])
    expect(await logged(api, SOLO_RAID_TAB)).toHaveLength(3)

    // It never moves on by itself: the season on the other device may be this very one.
    expect(stepper(app)).toContain('Season 37')
    expect(canSave(app)).toBe(false)
    await press(app, 'Read the sheet again')
    await settled(app)
    expect(stepper(app)).toContain('Season 38')
    expect(alerts(app)).toEqual([])
    expect(field(app, 'Boss').element.value).toBe('Kraken')
    expect(canSave(app)).toBe(true)
  })

  it('reads the sheet again after a failed read, from the form or a logged season', async () => {
    const api = seed()
    const app = await open('rush')
    useSheetsApi(failing(api, 'SoloRaid'))
    await turnTo(app, 'Solo')
    await fill(app)
    expect(text(saveButton(app))).toBe('Save season')
    expect(canSave(app)).toBe(false)
    await press(app, 'Previous season')
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => expect(alerts(app)).toEqual(['Google is away.']))
    useSheetsApi(api)
    await press(app, 'Next season')
    await press(app, 'Read the sheet again')
    await settled(app)
    expect(field(app, 'Boss').element.value).toBe('Kraken')
    expect(canSave(app)).toBe(true)
  })

  it('takes the error of a failed save along when its entry is discarded', async () => {
    vi.stubGlobal('confirm', () => true)
    const api = seed()
    const app = await open('solo')
    await fill(app)
    useSheetsApi({ ...api, batchUpdateValues: away })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    await turnTo(app, 'Rush')
    expect(alerts(app)).toEqual([])
    await turnTo(app, 'Solo')
    expect(alerts(app)).toEqual([])
    expect(text(saveButton(app))).toBe('Save season')
  })

  it('says once that the sheet cannot be read, and reads it again', async () => {
    const api = seed()
    useSheetsApi(failing(api, 'SoloRaid'))
    const app = await open('solo')
    expect(alerts(app)).toEqual(['Google is away.'])
    expect(app.find('.btn-save').exists()).toBe(false)

    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await settled(app)
    expect(alerts(app)).toEqual([])
    expect(stepper(app)).toContain('Season 37')
  })

  it('does not offer a season again when it landed but the read after it failed', async () => {
    const api = seed()
    const app = await open('solo')
    await fill(app)
    useSheetsApi({
      ...api,
      batchUpdateValues: async (...args) => {
        const done = await api.batchUpdateValues(...args)
        useSheetsApi(failing(api, 'SoloRaid'))
        return done
      },
      batchGetValues: away,
    })
    await saveButton(app).trigger('click')
    await says(app, "Saved to 'SoloRaid'!A5:G5.")
    await vi.waitFor(() => expect(alerts(app)).toEqual(['Google is away.']))
    expect(app.find('.btn-save').exists()).toBe(false)
    expect(await logged(api, SOLO_RAID_TAB)).toHaveLength(4)

    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await settled(app)
    expect(stepper(app)).toContain('Season 38')
  })

  it('starts at season 1 on an empty sheet', async () => {
    seed({ solo: [] })
    const app = await open('solo')
    expect(stepper(app)).toBe('Season 1new · not logged yet')
    expect(button(app, 'Previous season').element.disabled).toBe(true)
    expect(button(app, 'Next season').element.disabled).toBe(true)
  })

  it('hides the form when the last season is not a number', async () => {
    seed({ solo: [...SOLO, solo(0, TODAY, 'Kraken', 'Water', { season: 'next' })] })
    const app = await open('solo')
    expect(alerts(app)).toEqual([
      "The last season in column A of SoloRaid isn't a number. Fix it in the sheet, then reload.",
    ])
    expect(app.find('main input').exists()).toBe(false)
    expect(app.find('.btn-save').exists()).toBe(false)
    expect(stepper(app)).toBe('Season 36Nov 2026')
  })
})

describe('Union', () => {
  const list = (app: App) => app.findAll('main ul > li > button')
  const row = (app: App, name: string) => {
    const found = list(app).find((b) => text(b).includes(name))
    if (!found) throw new Error(`No row "${name}" among: ${list(app).map(text).join(' | ')}`)
    return found
  }
  /** The hits listed under a row. */
  const hits = (app: App, name: string) =>
    [...(row(app, name).element.parentElement?.querySelectorAll('ul > li') ?? [])].map((li) =>
      li.textContent.replace(/\s+/g, ' ').trim(),
    )

  it('opens on the newest season, by member in hard mode', async () => {
    seed()
    const app = await open('union')
    expect(stepper(app)).toBe(
      'Season 412026-12-05 → 2026-12-11Hard level 3 · 1 boss down · 1.23M HP left',
    )
    expect(button(app, 'Next season').element.disabled).toBe(true)
    expect(picked(app, 'Mode')).toBe('Hard')
    expect(picked(app, 'Group by')).toBe('Members')

    const mine = text(note(app, 'Your raid'))
    expect(mine).toContain('your hard raid')
    expect(mine).toContain('Rank#2 of 2 hitting')
    expect(mine).toContain('Damage3M')
    expect(mine).toContain('Share38%')
    expect(mine).toContain('Union total8M')
    const [first, second] = list(app).map(text)
    expect(first).toMatch(/^1Lumi5M.*1 hitbest 5M$/)
    expect(second).toMatch(new RegExp(`^2${ME}3M.*2 hitsbest 2M$`))
  })

  it('opens the hits of a member, several side by side', async () => {
    seed()
    const app = await open('union')
    expect(row(app, ME).attributes('aria-expanded')).toBe('false')
    await row(app, ME).trigger('click')
    await row(app, 'Lumi').trigger('click')
    expect(row(app, ME).attributes('aria-expanded')).toBe('true')
    const [first, second] = hits(app, ME)
    expect(first).toContain('Day 2')
    expect(first).toContain('Kraken lv 3')
    expect(first).toContain('2,000,000')
    expect(first).not.toContain('💀')
    expect(second).toContain('Modernia lv 3')
    expect(hits(app, 'Lumi')).toHaveLength(1)
    expect(app.findAll('[aria-label="final hit"]')).toHaveLength(2)

    await row(app, ME).trigger('click')
    expect(hits(app, ME)).toEqual([])
    expect(hits(app, 'Lumi')).toHaveLength(1)
  })

  it('shows a squad as icons, and as names where there is none', async () => {
    seed()
    const app = await open('union')
    await row(app, ME).trigger('click')
    const icons = () => app.findAll('.squad img').map((i) => i.attributes('alt'))
    expect(icons()).toEqual(['Rapi', 'Rapi', 'Anis'])
    expect(hits(app, ME)[0]).toContain('Ghost')
    // A missing file is a name too, whichever goes missing after it.
    for (const icon of app.findAll('.squad img').slice(1)) await icon.trigger('error')
    expect(icons()).toEqual(['Rapi'])
    expect(hits(app, ME)[1]).toMatch(/Rapi ?Anis/)
  })

  it('groups by boss, with who finished it', async () => {
    seed()
    serve('/bosses.json', { Kraken: { Iron: 'kraken_iron', Fire: 'kraken_fire' } })
    const app = await open('union')
    await row(app, ME).trigger('click')
    await press(group(app, 'Group by'), 'Bosses')
    const [kraken, modernia] = list(app)
    expect(text(kraken)).toContain('Kraken7M3-1')
    expect(text(kraken)).toContain('2 hits')
    expect(text(kraken)).toContain('finished by Lumi')
    expect(kraken.find('img[alt="weak to Water"]').exists()).toBe(true)
    await vi.waitFor(() =>
      expect(kraken.get('.boss img').attributes('src')).toContain('kraken_fire'),
    )
    expect(text(modernia)).toContain('1 hit')
    expect(text(modernia)).toContain(`finished by ${ME}`)
    expect(modernia.find('img[alt="weak to Iron"]').exists()).toBe(true)
    expect(kraken.attributes('aria-expanded')).toBe('false')

    // The biggest hit comes first.
    await kraken.trigger('click')
    const [first, second] = hits(app, 'Kraken')
    expect(first).toContain('Lumi')
    expect(first).toContain('💀')
    expect(second).toContain(ME)
    expect(second).toContain('Ghost')
    expect(second).not.toContain('💀')
    await kraken.trigger('click')
    expect(hits(app, 'Kraken')).toEqual([])
    // The member opened before is closed again.
    await press(group(app, 'Group by'), 'Members')
    expect(hits(app, ME)).toEqual([])
  })

  it('remembers the mode and the grouping, and closes the rows on a change', async () => {
    seed()
    const app = await open('union')
    await row(app, 'Lumi').trigger('click')
    await press(group(app, 'Mode'), 'Normal')
    expect(row(app, 'Lumi').attributes('aria-expanded')).toBe('false')
    expect(text(row(app, 'Lumi'))).toContain('500K')
    // Lumi alone hit in normal mode.
    expect(text(note(app, 'Your raid'))).toBe(
      'your normal raidUnion total500KNo normal hits from you this season.',
    )
    await press(group(app, 'Group by'), 'Bosses')
    app.unmount()
    const again = await open('union')
    expect(picked(again, 'Mode')).toBe('Normal')
    expect(picked(again, 'Group by')).toBe('Bosses')
  })

  it('steps to another season, whose small share keeps a decimal', async () => {
    seed()
    const app = await open('union')
    await row(app, 'Lumi').trigger('click')
    await press(app, 'Previous season')
    // Level 4 is ranked by damage, so its HP left stays out.
    expect(stepper(app)).toBe('Season 402026-11-05 → 2026-11-11Hard level 4 · 5 bosses down')
    expect(row(app, 'Lumi').attributes('aria-expanded')).toBe('false')
    expect(text(note(app, 'Your raid'))).toContain('Share9.4%')
    await press(group(app, 'Mode'), 'Normal')
    expect(text(app)).toContain('No normal hits this season.')
    expect(list(app)).toEqual([])
  })

  it('shows a season that UnionSeason does not hold, or holds in part', async () => {
    const dates = { startDate: '2026-11-05', endDate: '2026-11-11' }
    seed({
      hits: [...HITS, hit([39, 1, 'hard', 1], KRAKEN, ME, 1)],
      seasons: [
        { season: 39, ...dates },
        { season: 40, ...dates, mode: 'hard' },
      ],
    })
    const app = await open('union')
    expect(stepper(app)).toBe('Season 41')
    await press(app, 'Previous season')
    expect(stepper(app)).toBe('Season 402026-11-05 → 2026-11-11Hard level ?')
    await press(app, 'Previous season')
    expect(stepper(app)).toBe('Season 392026-11-05 → 2026-11-11')
  })

  it('says when no season is finished yet', async () => {
    seed({ hits: [], seasons: [] })
    const app = await open('union')
    expect(text(app)).toContain('No finished season in the sheet yet.')
    expect(alerts(app)).toEqual([])
  })

  it('says that the sheet cannot be read, and tries again', async () => {
    const api = seed()
    useSheetsApi(failing(api, 'UnionRaid'))
    const app = await open('union')
    expect(alerts(app)).toEqual(['Google is away.'])
    useSheetsApi(api)
    await press(app, 'Retry')
    await settled(app)
    expect(alerts(app)).toEqual([])
    expect(stepper(app)).toContain('Season 41')
  })

  it('reads the sheet once per session', async () => {
    const api = seed()
    const app = await open('union')
    await readCache.clear()
    useSheetsApi(failing(api, 'UnionRaid'))
    await router.push('/journal/equip')
    await router.push('/journal/raid')
    expect(stepper(app)).toContain('Season 41')
    expect(alerts(app)).toEqual([])
  })
})

describe('Rush', () => {
  const RUSH = [
    SOLO[0],
    solo(35, '2026-02-03', 'Gravedigger', 'Fire', { damage: 10_000_000, rank: '2.50%' }),
    solo(36, '2026-03-05', 'Mother Whale', 'Water', { damage: 12_500_000, rank: '#40' }),
    solo(37, '2026-05-07', 'Kraken', 'Water', { damage: 8_000_000, rank: 'good' }),
    solo(38, '2027-01-04', 'Modernia', 'Iron', { damage: 1_000_000 }),
  ]
  const lines = (app: App) => app.findAll('section[aria-labelledby=rush-seasons] li button')
  const totals = (app: App) =>
    app
      .findAll('section[aria-labelledby=rush-total] li')
      .map((li) => `${li.get('img').attributes('alt')}: ${text(li)}`)

  it("shows the year's best and the Raid Rush total", async () => {
    seed({ solo: RUSH })
    serve('/bosses.json', { 'Mother Whale': { Iron: 'whale_iron', Fire: 'whale_fire' } })
    const app = await open('rush')
    await vi.waitFor(() =>
      expect(note(app, 'Best rank of the year').get('img').attributes('src')).toContain(
        'whale_fire',
      ),
    )
    // January has no rank yet, so the page opens on the year before it.
    expect(stepper(app, 'Year')).toBe('Year 20263 seasons')
    expect(text(note(app, 'Best rank of the year'))).toBe(
      "#40the year's bestseason 36, Mother Whaletier 3 frame",
    )
    const total = text(app.get('section[aria-labelledby=rush-total]'))
    expect(total).toContain('22.5M22,500,000')
    expect(total).toContain('from 2026 seasons.')
    expect(totals(app)).toEqual([
      'Fire: Gravedigger · season 3510M',
      'Water: Mother Whale · season 3612.5M',
      'Wind: not fought this year',
      'Electric: not fought this year',
      'Iron: not fought this year',
    ])
    expect(app.get('section[aria-label="Rank chart"] [role=img]').attributes('aria-label')).toBe(
      'Rank per season: season 35 2.50%, season 36 #40, season 37 no rank yet',
    )
    expect(lines(app).map(text)).toEqual([
      'Season 37Krakenno rank yetMay · 8,000,000, open in Solo',
      'Season 36Mother Whale#40Mar · 12,500,000, open in Solo',
      'Season 35Gravedigger2.50%Feb · 10,000,000, open in Solo',
    ])
  })

  it('steps to a year without a rank', async () => {
    seed({ solo: RUSH })
    const app = await open('rush')
    expect(button(app, 'Previous year').element.disabled).toBe(true)
    await press(app, 'Next year')
    expect(stepper(app, 'Year')).toBe('Year 20271 season')
    expect(text(note(app, 'Best rank of the year'))).toBe('no rank yet this year')
    expect(lines(app)).toHaveLength(1)
    // The pick is kept while another tab is open.
    await turnTo(app, 'Union')
    await turnTo(app, 'Rush')
    expect(stepper(app, 'Year')).toContain('Year 2027')
  })

  it('names the seasons without a readable month', async () => {
    const bad = (n: number) => solo(n, 'soon', 'Kraken', 'Water', { damage: 1, rank: '#1' })
    seed({ solo: [...RUSH, bad(39)] })
    const app = await open('rush')
    expect(alerts(app)).toEqual([
      'Season 39 has no readable month in column B of SoloRaid, so Rush leaves it out. Fix it in the sheet, then reload.',
    ])
    app.unmount()
    seed({ solo: [...RUSH, bad(39), bad(40)] })
    expect(alerts(await open('rush'))).toEqual([
      'Seasons 39, 40 have no readable month in column B of SoloRaid, so Rush leaves them out. Fix it in the sheet, then reload.',
    ])
  })

  it('leaves an unknown weakness out of the total, and names its season', async () => {
    const ice = (n: number) => solo(n, '2026-06-01', 'Yeti', 'Ice', { damage: 99_000_000 })
    seed({ solo: [...RUSH, ice(39)] })
    const app = await open('rush')
    expect(text(app.get('section[aria-labelledby=rush-total]'))).toContain('22,500,000')
    expect(alerts(app)).toEqual([
      'Season 39 has an unknown weakness in SoloRaid, so the Raid Rush total leaves it out. Fix it in the sheet, then reload.',
    ])
    app.unmount()
    seed({ solo: [...RUSH, ice(39), ice(40)] })
    expect(alerts(await open('rush'))[0]).toContain('Seasons 39, 40 have an unknown weakness')
  })

  it('has no total without damage and a weakness', async () => {
    seed({ solo: [solo(35, '2026-02-03', 'Gravedigger', '', { damage: 'lots', rank: '7%' })] })
    const app = await open('rush')
    expect(app.find('section[aria-labelledby=rush-total]').exists()).toBe(false)
    expect(text(note(app, 'Best rank of the year'))).toContain('tier 2 frame')
    expect(lines(app).map(text)).toEqual(['Season 35Gravedigger7.00%Feb, open in Solo'])
    expect(lines(app)[0].find('img').exists()).toBe(false)
  })

  it('opens a season in Solo, the same one again too', async () => {
    seed({ solo: RUSH })
    const app = await open('rush')
    await lines(app)[1].trigger('click')
    await settled(app)
    expect(selected(app)).toBe('Solo')
    expect(stepper(app)).toBe('Season 36Mar 2026')
    await press(app, 'Previous season')
    await turnTo(app, 'Rush')
    await lines(app)[1].trigger('click')
    expect(stepper(app)).toBe('Season 36Mar 2026')
    // Solo is the tab remembered.
    app.unmount()
    expect(selected(await open())).toBe('Solo')
  })

  it('uses what Solo has read', async () => {
    const api = seed({ solo: RUSH })
    const app = await open('solo')
    useSheetsApi(failing(api, 'SoloRaid'))
    await turnTo(app, 'Rush')
    expect(alerts(app)).toEqual([])
    expect(lines(app)).toHaveLength(3)
  })

  it('leaves a picked year that is gone from the sheet', async () => {
    seed({ solo: RUSH })
    const app = await open('rush')
    await press(app, 'Next year')
    seed({ solo: RUSH.slice(0, -1) })
    await turnTo(app, 'Solo')
    await turnTo(app, 'Rush')
    expect(stepper(app, 'Year')).toContain('Year 2026')
  })

  it('says when no season is logged from 2026 on', async () => {
    seed({ solo: [SOLO[0]] })
    const app = await open('rush')
    expect(text(app)).toContain('No Solo Raid season logged from 2026 on yet.')
    app.unmount()
    seed({ solo: [] })
    expect(text(await open('rush'))).toContain('No Solo Raid season logged from 2026 on yet.')
  })

  it('says that the sheet cannot be read, and reads it again', async () => {
    const api = seed({ solo: RUSH })
    useSheetsApi(failing(api, 'SoloRaid'))
    const app = await open('rush')
    expect(alerts(app)).toEqual(['Google is away.'])
    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await settled(app)
    expect(alerts(app)).toEqual([])
    expect(stepper(app, 'Year')).toContain('Year 2026')
  })

  it('keeps the last read when a later one fails', async () => {
    const api = seed({ solo: RUSH })
    const app = await open('rush')
    // Solo reads the sheet again when it first opens.
    useSheetsApi(failing(api, 'SoloRaid'))
    await turnTo(app, 'Solo')
    await turnTo(app, 'Rush')
    expect(alerts(app)).toEqual([
      "Couldn't read the sheet again, so this is the last read. Google is away.",
    ])
    expect(lines(app)).toHaveLength(3)
    useSheetsApi(api)
    await press(app, 'Retry')
    await settled(app)
    expect(alerts(app)).toEqual([])
    expect(buttons(app)).not.toContain('Retry')
  })
})
