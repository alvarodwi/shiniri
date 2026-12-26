import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  LEVEL_COST_TAB,
  LEVEL_TAB,
  OUTPOST_RATES_TAB,
  PROFILE_TAB,
  SPREADSHEETS,
} from '@/config/sheets'
import { router } from '@/router'
import { caseShot } from '@/services/outpost/readCases.fixture'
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
import { choose, picture } from '@/testing/images'
import { away, failing, fillSheet, logged, rows } from '@/testing/sheet'
import type { Cell } from '@/types/sheet'

const TODAY = '2026-12-20'
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) }))
afterEach(() => void vi.useRealTimers())

const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Journal')!.audit

// Metadata holds the rates in A:D and, beside them, what a synchro level costs in Y:AB.
const GAP = Array<Cell>(20).fill('')
const metadata = (
  costHeaders: readonly string[] = LEVEL_COST_TAB.headers,
): Parameters<typeof fillSheet>[number] => [
  OUTPOST_RATES_TAB,
  [
    [5, 10, 20, 2, ...GAP, ...costHeaders],
    [6, 20, 40, 4, ...GAP, 100, 1000, 2000, 100],
    ...Array.from({ length: 9 }, (_, i) => ['', '', '', '', ...GAP, 101 + i, 1000, 2000, 100]),
  ],
]
const PROFILE = {
  date: '2026-12-19',
  outpostLevel: 5,
  synchroLevel: 102,
  credits: 5000,
  battleData: 5000,
  coreDust: 150,
}
// Two days a level.
const LEVELS = [
  { synchroLevel: 90, date: '2026-11-20' },
  { synchroLevel: 95, date: '2026-11-30' },
  { synchroLevel: 100, date: '2026-12-10' },
]
type Row = Record<string, Cell>
type Seed = { profile?: Row; levels?: Row[]; meta?: ReturnType<typeof metadata> }
const seed = ({ profile = PROFILE, levels = LEVELS, meta = metadata() }: Seed = {}) =>
  fillSheet(meta, rows(PROFILE_TAB, profile), rows(LEVEL_TAB, ...levels))

async function open(path = '/journal/outpost') {
  const app = await openApp(path)
  await vi.waitFor(() => expect(text(app)).not.toMatch(/Reading the (sheet|level log)…/))
  return app
}

const selected = (app: App) => text(app.get('[role=tab][aria-selected=true]'))
/** The tabs whose panels can be seen. */
const shown = (app: App) =>
  app
    .findAll('[role=tabpanel]')
    .filter((p) => p.isVisible())
    .map((p) => text(app.get(`#${p.attributes('aria-labelledby')}`)))
const input = (app: App, name: string) => app.get<HTMLInputElement>(`input[aria-label="${name}"]`)
const total = (app: App) => app.get('[aria-label=Total]').findAll('dl > div').map(text)
const NOTHING = ['Core Dust0', 'Battle Data0', 'Credits0']
/** Types without leaving the field: setValue does both. */
function type(
  into: { element: HTMLInputElement; trigger: (e: string) => Promise<void> },
  words: string,
) {
  into.element.value = words
  return into.trigger('input')
}
const note = (app: App, name: string) => app.get(`section[aria-label="${name}"]`)

describe('boxes', () => {
  it('adds up what is counted, and the funds when asked', async () => {
    seed()
    const app = await open()
    expect(selected(app)).toBe('Resource gen')
    expect(shown(app)).toEqual(['Resource gen'])
    expect(field(app, 'Outpost level').element.value).toBe('5')
    expect(text(app)).toContain('Last logged in Profile: 5.')
    expect(total(app)).toEqual(NOTHING)

    // At the rates of level 5, with the Tactics Academy maxed.
    await input(app, '1H Core Dust boxes').setValue('2')
    await input(app, '24H Credits boxes').setValue('1')
    await input(app, 'Challenger boxes opened as Battle Data').setValue('1')
    const boxes = ['Core Dust348', 'Battle Data88,458', 'Credits23,040']
    expect(total(app)).toEqual(boxes)

    // Funds stay out of the total until they are asked for.
    const choices = group(app, 'Count in the total')
    expect(choices.findAll('button').map(text)).toEqual(['+ Boxes', '+ Funds'])
    expect(text(choices.get('[aria-pressed=true]'))).toBe('+ Boxes')
    await input(app, 'CG supply boxes opened as 3H Credits').setValue('2')
    await input(app, '1H growth sets').setValue('1')
    expect(total(app)).toEqual(boxes)
    await press(group(app, 'Count in the total'), '+ Funds')
    expect(total(app)).toEqual(['Core Dust522', 'Battle Data90,198', 'Credits29,760'])
    await press(group(app, 'Count in the total'), '+ Boxes')
    expect(total(app)).toEqual(boxes)
  })

  it('says what one box gives', async () => {
    seed()
    const app = await open()
    const each = (name: string) => text(app.get(`label:has(input[aria-label="${name}"])`))
    expect(each('1H Core Dust boxes')).toBe('174')
    expect(each('24H Battle Data boxes')).toBe('41,760')
    expect(each('Challenger boxes opened as Core Dust')).toBe('16')
    expect(each('CG supply boxes opened as 3H Credits')).toBe('3H Credits 2,880')
    expect(each('2H growth sets')).toBe('2H 348 3,480 1,920')
  })

  it('remembers the counts and what the total takes in', async () => {
    seed()
    const app = await open()
    await input(app, '8H Battle Data boxes').setValue('3')
    await press(group(app, 'Count in the total'), '+ Funds')
    app.unmount()

    const again = await open()
    expect(input(again, '8H Battle Data boxes').element.value).toBe('3')
    expect(total(again)).toEqual(['Core Dust0', 'Battle Data41,760', 'Credits0'])
    expect(text(group(again, 'Count in the total').get('[aria-pressed=true]'))).toBe('+ Funds')
  })

  it('clears the counts, and brings them back until the next edit', async () => {
    seed()
    const app = await open()
    expect(button(app, 'Clear counts').element.disabled).toBe(true)
    await input(app, '1H Core Dust boxes').setValue('2')
    await input(app, '1H growth sets').setValue('4')

    await press(app, 'Clear counts')
    expect(total(app)).toEqual(NOTHING)
    expect(input(app, '1H Core Dust boxes').element.value).toBe('')
    await press(app, 'Undo clear')
    expect(total(app)).toEqual(['Core Dust348', ...NOTHING.slice(1)])
    expect(input(app, '1H growth sets').element.value).toBe('4')

    await press(app, 'Clear counts')
    await input(app, '1H Credits boxes').setValue('1')
    // Undo would now throw the new count away.
    expect(app.findAll('button').map(text)).not.toContain('Undo clear')
    expect(button(app, 'Clear counts').element.disabled).toBe(false)
  })

  it('takes whole counts only, up to a million', async () => {
    seed()
    const app = await open()
    const count = input(app, '1H Core Dust boxes')
    for (const [typed, kept, dust] of [
      ['2', '2', '348'],
      ['2.5', '2', '348'],
      ['5000000', '1000000', '174,000,000'],
      ['-5', '', '0'],
    ]) {
      await type(count, typed)
      await count.trigger('change')
      expect(count.element.value, typed).toBe(kept)
      expect(total(app)[0], typed).toBe(`Core Dust${dust}`)
    }
  })

  it('counts at another outpost level, and says when it has no rates', async () => {
    seed()
    const app = await open()
    await input(app, '1H Core Dust boxes').setValue('1')
    const level = field(app, 'Outpost level')
    await level.setValue('6')
    expect(total(app)[0]).toBe('Core Dust348')

    await level.setValue('7')
    expect(text(app.get('main [role=alert]'))).toBe('Metadata has no rates for level 7.')
    expect(app.find('[aria-label=Total]').exists()).toBe(false)
    await type(level, '6')
    await type(level, '6.5')
    await level.trigger('change')
    expect(level.element.value).toBe('6')
    // An emptied field is no level, not an unknown one.
    await level.setValue('')
    expect(app.find('main [role=alert]').exists()).toBe(false)
  })

  it('asks for the level when Profile has none', async () => {
    seed({ profile: { date: '2026-12-19' } })
    const app = await open()
    expect(text(app)).toContain('No level logged in Profile.')
    expect(app.find('[aria-label=Total]').exists()).toBe(false)
    await field(app, 'Outpost level').setValue('5')
    expect(total(app)).toEqual(NOTHING)
  })

  it('works when the browser stores nothing, or holds junk', async () => {
    seed()
    localStorage.setItem('shiniri.outpost.boxes', '{not json')
    localStorage.setItem('shiniri.outpost.goal', '"soon"')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    const app = await open()
    expect(total(app)).toEqual(NOTHING)
    expect(field(app, 'Goal level').element.value).toBe('105')
    await input(app, '1H Core Dust boxes').setValue('1')
    expect(total(app)[0]).toBe('Core Dust174')
  })

  it('reads the old switch for boxes', async () => {
    seed()
    localStorage.setItem('shiniri.outpost.useBoxes', 'true')
    const app = await open()
    expect(text(group(app, 'Resources to use').get('[aria-pressed=true]'))).toBe('+ Boxes')
  })
})

// Reading a real shot takes seconds when every test file runs at once, with coverage.
describe('a screenshot', { timeout: 30_000 }, () => {
  async function read(app: App, file: string) {
    await press(app, 'Read a screenshot')
    const dialog = app.get<HTMLDialogElement>('dialog[aria-label="Read a screenshot"]')
    expect(dialog.element.open).toBe(true)
    expect(text(dialog)).toContain('Drag the Inventory (Consumable tab) screenshot here')
    expect(text(dialog)).toContain('Cases not in the shot keep theirs.')
    await choose(dialog.get<HTMLInputElement>('input[type=file]'), picture(caseShot(file)))
    await vi.waitFor(() => expect(dialog.element.open).toBe(false), 20_000)
  }

  it('fills the cases it shows and keeps the others', async () => {
    seed()
    const app = await open()
    await input(app, '4H Core Dust boxes').setValue('5')
    await input(app, '24H Core Dust boxes').setValue('99')
    await input(app, 'Challenger boxes opened as Core Dust').setValue('7')

    await read(app, 'Screenshot_20261127_183259.png')
    await says(app, 'Filled 17 cases; 1 case not in the shot kept its count.')
    expect(input(app, '24H Core Dust boxes').element.value).toBe('8')
    expect(input(app, '1H Core Dust boxes').element.value).toBe('1010')
    expect(input(app, '1H Credits boxes').element.value).toBe('228')
    expect(input(app, '4H Core Dust boxes').element.value).toBe('5')
    expect(input(app, 'Challenger boxes opened as Core Dust').element.value).toBe('7')
  })

  it('says how many cases it kept', async () => {
    seed()
    const app = await open()
    await input(app, '12H Credits boxes').setValue('9')
    await read(app, 'Screenshot_20261219-223850.png')
    await says(app, 'Filled 13 cases; 5 cases not in the shot kept their counts.')
    expect(input(app, '1H Core Dust boxes').element.value).toBe('47')
    expect(input(app, '12H Credits boxes').element.value).toBe('9')
  })

  it('names no other cases when it shows all of them, and ends the undo of a clear', async () => {
    seed()
    const app = await open()
    await input(app, '1H Core Dust boxes').setValue('1')
    await press(app, 'Clear counts')
    await read(app, 'Screenshot_20261203-204647.png')
    await says(app, 'Filled 18 cases.')
    expect(app.findAll('button').map(text)).not.toContain('Undo clear')
  })

  it('fills nothing from another screen', async () => {
    seed()
    const app = await open()
    await press(app, 'Read a screenshot')
    const dialog = app.get<HTMLDialogElement>('dialog[aria-label="Read a screenshot"]')
    const black = { width: 400, height: 300, data: new Uint8Array(400 * 300 * 4) }
    await choose(dialog.get<HTMLInputElement>('input[type=file]'), picture(black))
    await vi.waitFor(() => expect(text(dialog.get('[role=alert]'))).toContain('not recognised'))
    expect(dialog.element.open).toBe(true)
    expect(text(app)).not.toContain('Filled')
    expect(total(app)).toEqual(NOTHING)
  })
})

describe('the Level-up sim', () => {
  it('spends the boxes counted on Resource gen', async () => {
    seed()
    const app = await open()
    await input(app, '1H Core Dust boxes').setValue('1')
    await input(app, '1H Battle Data boxes').setValue('1')
    await press(app, 'Level-up sim')
    expect(shown(app)).toEqual(['Level-up sim'])
    expect(app.find('[aria-label=Total]').exists()).toBe(false)
    expect(text(app)).toContain('Short on Core Dust and Battle Data.')

    await press(group(app, 'Resources to use'), '+ Boxes')
    expect(text(app)).toContain('You have enough.')
    // One choice, shared with the total.
    await press(group(app, 'Resources to use'), '+ Funds')
    await press(app, 'Resource gen')
    expect(text(group(app, 'Count in the total').get('[aria-pressed=true]'))).toBe('+ Funds')
  })

  it('says when the level costs cannot be read, and leaves the boxes be', async () => {
    seed({ meta: metadata(['', '', '', '']) })
    const app = await open('/journal/outpost?tab=sim')
    expect(text(app.get('#outpost-panel-sim [role=alert]'))).toBe(
      'Metadata: no `level` header row in columns Y:AB.',
    )
    await press(app, 'Resource gen')
    expect(total(app)).toEqual(NOTHING)
  })
})

describe('the Level tab', () => {
  const chart = (app: App) => app.get('svg[role=img]').attributes('aria-label')
  const jumps = (app: App) => group(app, 'Levels gained')

  it('logs a row per milestone, and moves the chart and the pace', async () => {
    const api = seed()
    const app = await open('/journal/outpost?tab=level')
    expect(text(note(app, 'Level'))).toContain('Last logged: 100 on 10 Dec 2026 (10 days ago).')
    expect(text(note(app, 'Pace'))).toContain('≈ 2.0 days a level')
    expect(jumps(app).findAll('button').map(text)).toEqual(['+5', '+10', '+15', '+20'])
    // The next milestone is picked from the start.
    expect(text(jumps(app).get('[aria-pressed=true]'))).toBe('+5')
    expect(chart(app)).toBe('Level 90 on 2026-11-20 to 100 on 2026-12-10, next 105 on 2026-12-20')

    await press(jumps(app), '+10')
    expect(chart(app)).toContain('next 110 on 2026-12-20')
    await field(app, 'Notes').setValue('=event')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 2 rows. Pick the next level to log more.')
    expect(text(app)).toContain("Saved 2 rows to 'LevelLog'!A5:D6.")

    expect((await logged(api, LEVEL_TAB)).slice(3)).toEqual([
      ['105', TODAY, '=IF(B6="","",B6-B5)'],
      ['110', TODAY, '=IF(B7="","",B7-B6)', '=event'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Level', "'LevelLog'!A5:D6", '2'],
    ])
    expect(text(note(app, 'Level'))).toContain('Last logged: 110 on 20 Dec 2026 (today).')
    expect(chart(app)).toBe('Level 90 on 2026-11-20 to 110 on 2026-12-20')
    expect(text(note(app, 'Pace'))).toContain('≈ 1.5 days a level')

    // A second tap can't log it again: the next level waits for a pick.
    expect(canSave(app)).toBe(false)
    expect(jumps(app).find('[aria-pressed=true]').exists()).toBe(false)
    expect(field(app, 'Notes').element.value).toBe('')
    await press(jumps(app), '+5')
    expect(canSave(app)).toBe(true)
  })

  it('drops the word of the last save once the date is edited', async () => {
    seed()
    const app = await open('/journal/outpost?tab=level')
    await press(app, 'Change')
    await saveButton(app).trigger('click')
    await says(app, 'Pick the next level to log more.')
    await field(app, 'Date').setValue('2026-12-21')
    expect(text(app)).not.toContain('Pick the next level to log more.')
    expect(text(app)).toContain('Pick how many levels you gained.')
  })

  it('leads to the next milestones from a level typed by hand, by what each really gains', async () => {
    const api = seed({ levels: [{ synchroLevel: 102, date: '2026-12-10' }] })
    const app = await open('/journal/outpost?tab=level')
    expect(jumps(app).findAll('button').map(text)).toEqual(['+3', '+8', '+13', '+18'])
    expect(text(jumps(app).get('[aria-pressed=true]'))).toBe('+3')
    await press(jumps(app), '+8')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 2 rows')
    expect((await logged(api, LEVEL_TAB)).slice(1).map((r) => r[0])).toEqual(['105', '110'])
  })

  it('opens the date by itself when the last level is dated later than today', async () => {
    seed({ levels: [{ synchroLevel: 100, date: '2026-12-22' }] })
    const app = await open('/journal/outpost?tab=level')
    expect(text(note(app, 'Level'))).toContain('Last logged: 100 on 22 Dec 2026.')
    const date = field(app, 'Date')
    expect(date.element.value).toBe(TODAY)
    expect(date.attributes('aria-invalid')).toBe('true')
    expect(text(app.get(`#${date.attributes('aria-describedby')}`))).toBe(
      'Date is before the last logged level (22 Dec 2026).',
    )
  })

  it('shows the date of a draft that is a day old, and moves an empty form on', async () => {
    seed({ levels: [{ synchroLevel: 100, date: '2026-12-19' }] })
    const app = await open('/journal/outpost?tab=level')
    expect(text(note(app, 'Level'))).toContain('(yesterday)')
    expect(text(app)).toContain('Logged for 20 Dec 2026.')
    await router.push('/journal/equip')
    vi.setSystemTime(new Date('2026-12-21T12:00:00Z'))
    await router.push('/journal/outpost?tab=level')
    await says(app, 'Logged for 21 Dec 2026.')

    await field(app, 'Notes').setValue('event')
    await router.push('/journal/equip')
    vi.setSystemTime(new Date('2026-12-22T12:00:00Z'))
    await router.push('/journal/outpost?tab=level')
    await vi.waitFor(() => expect(field(app, 'Date').element.value).toBe('2026-12-21'))
    await says(app, 'This is for 21 Dec 2026. A new day has started since.')
  })

  it('logs on another day, but not before the last level', async () => {
    const api = seed()
    const app = await open('/journal/outpost?tab=level')
    expect(text(note(app, 'Level'))).toContain('Logged for 20 Dec 2026.')
    await press(app, 'Change')
    await field(app, 'Date').setValue('2026-12-09')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Date is before the last logged level (10 Dec 2026).')
    await field(app, 'Date').setValue('')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Pick a date.')

    await field(app, 'Date').setValue('2026-12-18')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 1 row.')
    expect((await logged(api, LEVEL_TAB)).at(-1)!.slice(0, 2)).toEqual(['105', '2026-12-18'])
  })

  it('has the first level typed', async () => {
    const api = seed({ levels: [] })
    const app = await open('/journal/outpost?tab=level')
    expect(text(note(app, 'Level'))).toContain('Nothing logged yet.')
    expect(app.find('svg[role=img]').exists()).toBe(false)
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Enter a multiple of 5.')

    const level = field(app, 'Synchro level')
    await type(level, '203')
    expect(canSave(app)).toBe(false)
    expect(level.attributes('aria-invalid')).toBe('true')
    // Leaving the field rounds it up to a milestone.
    await level.trigger('change')
    expect(level.element.value).toBe('205')
    expect(level.attributes('aria-invalid')).toBeUndefined()
    await level.setValue('')
    expect(canSave(app)).toBe(false)
    await level.setValue('205')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 1 row.')
    expect(await logged(api, LEVEL_TAB)).toEqual([['205', TODAY, '=IF(B3="","",B3-B2)']])
  })

  it('says why a save failed, and saves it once on the next try', async () => {
    const api = seed()
    const app = await open('/journal/outpost?tab=level')
    await field(app, 'Notes').setValue('event')
    useSheetsApi({
      ...api,
      batchUpdateValues: () => Promise.reject(new Error('Google said no.')),
    })
    await saveButton(app).trigger('click')
    await says(app, 'Google said no.')
    expect(text(saveButton(app))).toBe('Try again: Save level')
    expect(await logged(api, LEVEL_TAB)).toHaveLength(3)
    expect(await logged(api, AUDIT_TAB)).toEqual([])

    useSheetsApi(api)
    await saveButton(app).trigger('click')
    await says(app, 'Saved 1 row.')
    expect(text(app)).not.toContain('Google said no.')
    expect((await logged(api, LEVEL_TAB)).slice(3)).toEqual([
      ['105', TODAY, '=IF(B6="","",B6-B5)', 'event'],
    ])
  })

  it('refuses a level that another device logged meanwhile', async () => {
    const api = seed()
    const app = await open('/journal/outpost?tab=level')
    await api.batchUpdateValues(LEVEL_TAB.spreadsheetId, [
      { range: "'LevelLog'!A5:B5", rows: [[105, '2026-12-20']] },
    ])
    await saveButton(app).trigger('click')
    await says(app, 'Level 105 is not above the last logged level (105).')
    // Form and chart agree on what is logged now.
    expect(text(note(app, 'Level'))).toContain('Last logged: 105 on 20 Dec 2026 (today).')
    expect(chart(app)).toBe('Level 90 on 2026-11-20 to 105 on 2026-12-20')
    expect(await logged(api, LEVEL_TAB)).toHaveLength(4)
    expect(await logged(api, AUDIT_TAB)).toEqual([])
  })

  it('logs nothing twice when the sheet fails right after a save', async () => {
    const api = seed()
    const app = await open('/journal/outpost?tab=level')
    let down = false
    useSheetsApi({
      ...api,
      batchUpdateValues: async (...args) => {
        const res = await api.batchUpdateValues(...args)
        down = true
        return res
      },
      getValues: (...args) => (down ? away() : api.getValues(...args)),
      batchGetValues: (...args) => (down ? away() : api.batchGetValues!(...args)),
    })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    expect(text(app)).toContain("Saved 1 row to 'LevelLog'!A5:D5.")

    expect(canSave(app)).toBe(false)
    expect(text(saveButton(app))).toBe('Save level')

    useSheetsApi(api)
    await press(app.get('#outpost-panel-level'), 'Read the sheet again')
    await says(app, 'Last logged: 105')
    expect(await logged(api, LEVEL_TAB)).toHaveLength(4)
  })
})

describe('the open tab', () => {
  it('follows an old Level bookmark while Outpost is on screen', async () => {
    seed()
    const app = await open()
    await router.push('/journal/outpost?tab=level')
    await vi.waitFor(() => expect(selected(app)).toBe('Level'))
    await vi.waitFor(() => expect(address()).toBe('/journal/outpost'))
  })

  it('comes once from an old Level bookmark, which leaves a clean address', async () => {
    seed()
    const app = await open('/journal/level')
    expect(selected(app)).toBe('Level')
    expect(shown(app)).toEqual(['Level'])
    await vi.waitFor(() => expect(address()).toBe('/journal/outpost'))
    await press(app, 'Level-up sim')
    expect(selected(app)).toBe('Level-up sim')
    expect(address()).toBe('/journal/outpost')
    app.unmount()
    expect(selected(await open())).toBe('Resource gen')
  })

  it('is Resource gen for a tab that does not exist', async () => {
    seed()
    const app = await open('/journal/outpost?tab=boxes')
    expect(selected(app)).toBe('Resource gen')
    await vi.waitFor(() => expect(address()).toBe('/journal/outpost'))
  })

  it('keeps what was typed in the others', async () => {
    seed()
    const app = await open()
    await field(app, 'Outpost level').setValue('6')
    await press(app, 'Level')
    await field(app, 'Notes').setValue('draft')
    await press(app, 'Resource gen')
    expect(field(app, 'Outpost level').element.value).toBe('6')
    await press(app, 'Level')
    expect(field(app, 'Notes').element.value).toBe('draft')
  })
})

describe('when the sheet cannot be read', () => {
  it('says so on the calculators, and still logs a level', async () => {
    const api = seed()
    useSheetsApi(failing(api, 'Metadata'))
    const app = await openApp('/journal/outpost')
    await says(app, 'Reading the sheet…')
    await vi.waitFor(() => expect(text(app.get('main [role=alert]'))).toBe('Google is away.'))
    expect(app.find('[aria-label=Total]').exists()).toBe(false)
    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => expect(total(app)).toEqual(NOTHING))
    await press(app, 'Level')
    expect(app.find('main [role=alert]').exists()).toBe(false)
    await saveButton(app).trigger('click')
    await says(app, 'Saved 1 row.')
  })

  it('reads only the level costs again when those failed', async () => {
    seed({ meta: metadata(['nothing', 'to', 'see', 'here']) })
    const app = await open('/journal/outpost?tab=sim')
    expect(text(app.get('#outpost-panel-sim [role=alert]'))).toContain('no `level` header row')
    await readCache.clear()
    seed()
    await press(app.get('#outpost-panel-sim'), 'Read the sheet again')
    await says(app, 'Short on Core Dust and Battle Data.')
  })

  it('waits for the level log with only the pace', async () => {
    const never = () => new Promise<never>(() => {})
    useSheetsApi(failing(seed(), 'LevelLog', never))
    const app = await openApp('/journal/outpost?tab=sim')
    await says(app, 'Short on Core Dust and Battle Data.')
    expect(text(note(app, 'Pace'))).toBe('PaceReading the level log…')
  })

  it('says so on the Level tab and in the pace, and still counts boxes', async () => {
    const api = seed()
    useSheetsApi(failing(api, 'LevelLog'))
    const app = await open()
    expect(total(app)).toEqual(NOTHING)
    expect(text(note(app, 'Pace'))).toBe(
      "PaceCouldn't read the level log: Google is away. Read the sheet again",
    )
    await press(app, 'Level')
    const level = app.get('#outpost-panel-level')
    expect(text(level.get('[role=alert]'))).toBe('Google is away.')
    // Not an empty log, which would ask for a first level.
    expect(text(level)).toContain("Couldn't read the level log")
    expect(text(level)).not.toContain('Nothing logged yet.')
    expect(app.find('#level-target').exists()).toBe(false)
    expect(text(saveButton(app))).toBe('Save level')
    await field(app, 'Notes').setValue('keep me')

    useSheetsApi(api)
    await press(level, 'Read the sheet again')
    await says(app, 'Last logged: 100')
    expect(field(app, 'Notes').element.value).toBe('keep me')
  })
})
