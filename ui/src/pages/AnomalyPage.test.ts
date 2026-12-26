import type { DOMWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ANOMALY_TAB, GEAR_TAB, SPREADSHEETS } from '@/config/sheets'
import { frame } from '@/services/anomaly/readScreenshot.fixture'
import { useSheetsApi } from '@/stores/authStore'
import {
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
import { reduceMotion } from '@/testing/browser'
import { choose, picture } from '@/testing/images'
import { fillSheet, logged, rows } from '@/testing/sheet'
import type { Cell } from '@/types/sheet'

const TODAY = '2026-12-20'
const YESTERDAY = '2026-12-19'
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) })
  // No beat before a fold.
  reduceMotion()
})
afterEach(() => void vi.useRealTimers())

const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Journal')!.audit

const ULTRA = {
  date: YESTERDAY,
  boss: 'Ultra',
  stage: 7,
  dropped: true,
  modules: 1,
  class: 'Attacker',
  manufacturer: 'Tetra',
  dropType: 'Helmet',
}
const KRAKEN = {
  date: YESTERDAY,
  boss: 'Kraken',
  stage: 9,
  dropped: true,
  modules: 2,
  dropType: 'Modules',
}
const seed = (...runs: Record<string, Cell>[]) =>
  fillSheet(rows(ANOMALY_TAB, ...runs), rows(GEAR_TAB))

async function open() {
  const app = await openApp('/journal/anomaly')
  await vi.waitFor(() => expect(text(app)).not.toContain('Reading the sheet…'))
  return app
}

const note = (app: App, name: string) => app.get(`section[aria-label="${name}"]`)
const run = (app: App, n: number) => note(app, `Run ${n}`)
const runs = (app: App) => app.findAll('section[aria-label^="Run "]')
const tap = (within: Parameters<typeof group>[0], where: string, what: string) =>
  press(group(within, where), what)
const pressed = (within: Parameters<typeof group>[0], where: string) =>
  text(group(within, where).get('[aria-pressed=true]'))
/** What a run is set to, as its summary says it. */
const summary = (of: Pick<DOMWrapper<Element>, 'get'>) => text(of.get('summary'))
const modules = (app: App) => runs(app).map((r) => pressed(r, 'Modules'))
const total = (app: App) =>
  app
    .get('section[aria-labelledby=day-total]')
    .findAll('li')
    .map((li) => {
      const said = li.find('.sr-only')
      return said.exists() ? text(said) : text(li)
    })

async function gear(app: App, n: number, slot: string, manufacturer: string, classType: string) {
  await tap(run(app, n), `${slot} manufacturer`, manufacturer)
  await tap(run(app, n), `${slot} class`, classType)
}

const loggedRuns = (app: App) => app.get('section[aria-label="Logged runs"]')

describe('a day filled by hand', () => {
  it('logs a normal day and its gear', async () => {
    const api = seed(ULTRA)
    const app = await open()
    expect(field(app, 'Date').element.value).toBe(TODAY)
    // Every run starts from the last one logged.
    expect(runs(app)).toHaveLength(5)
    for (const r of runs(app)) expect(summary(r)).toContain('Ultra Stage 7 · drops Helmet')
    expect(text(saveButton(app))).toBe('Save 5 runs for 20 Dec 2026')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Pick the gear for run 1 ›')
    expect(total(app)).toEqual(['0 modules', '5 to pick'])

    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    await tap(run(app, 1), 'Modules', '2')
    expect(text(app)).toContain('Pick the gear for run 2 ›')
    expect(summary(run(app, 1))).toContain('Dropped · 2 modules')

    await tap(run(app, 2), 'Drop', 'No drop')
    await tap(run(app, 2), 'Modules', '1')
    expect(summary(run(app, 2))).toContain('No drop · 1 module')
    expect(run(app, 2).find('[aria-label="Helmet class"]').exists()).toBe(false)

    // Boss and stage carry on to the later runs, not to the earlier ones.
    await tap(run(app, 3), 'Boss', 'Harvester')
    await tap(run(app, 3), 'Stage', '9')
    expect(runs(app).map((r) => summary(r).match(/Stage \d · drops (Helmet|Boots)/)![0])).toEqual([
      'Stage 7 · drops Helmet',
      'Stage 7 · drops Helmet',
      'Stage 9 · drops Boots',
      'Stage 9 · drops Boots',
      'Stage 9 · drops Boots',
    ])
    // Stage 9 always drops, so there is nothing to ask.
    expect(run(app, 3).find('[aria-label=Drop]').exists()).toBe(false)
    await gear(app, 3, 'Boots', 'Elysion', 'Attacker')
    await gear(app, 4, 'Boots', 'Elysion', 'Attacker')
    await tap(run(app, 5), 'Boss', 'Kraken')
    await tap(run(app, 5), 'Modules', '3')
    await press(run(app, 5), 'Add note')
    await run(app, 5).get('[aria-label=Note]').setValue('=close one')

    expect(total(app)).toEqual([
      '6 modules',
      'Tetra Defender Helmet, 1',
      'Elysion Attacker Boots, 2',
    ])
    expect(text(app)).not.toContain('Pick the gear')
    expect(canSave(app)).toBe(true)
    await saveButton(app).trigger('click')

    await says(app, 'Log the next day')
    expect(text(app)).toContain("Saved 5 runs. 'Anomaly'!A3:I7")
    expect(text(app)).toContain("Saved 3 gear pieces. 'Gear'!A2:E4")
    expect((await logged(api, ANOMALY_TAB)).slice(1)).toEqual([
      [TODAY, 'Ultra', '7', 'TRUE', '2', 'Defender', 'Tetra', 'Helmet'],
      [TODAY, 'Ultra', '7', 'FALSE', '1', '', '', 'Helmet'],
      [TODAY, 'Harvester', '9', 'TRUE', '0', 'Attacker', 'Elysion', 'Boots'],
      [TODAY, 'Harvester', '9', 'TRUE', '0', 'Attacker', 'Elysion', 'Boots'],
      [TODAY, 'Kraken', '9', 'TRUE', '3', '', '', 'Modules', '=close one'],
    ])
    expect(await logged(api, GEAR_TAB)).toEqual([
      [TODAY, 'Anomaly Interception', 'Defender', 'Tetra', 'Helmet'],
      [TODAY, 'Anomaly Interception', 'Attacker', 'Elysion', 'Boots'],
      [TODAY, 'Anomaly Interception', 'Attacker', 'Elysion', 'Boots'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Anomaly', "'Anomaly'!A3:I7, 'Gear'!A2:E4", '8'],
    ])
    // The day is logged now, so there is no form to save it from again.
    expect(app.find('.btn-save').exists()).toBe(false)
    expect(loggedRuns(app).findAll('ol > li')).toHaveLength(5)
  })

  it('logs ten runs on a double day, and keeps the hidden five when it is turned off', async () => {
    const api = seed(KRAKEN)
    const app = await open()
    await tap(app, 'Double day', 'Double day')
    expect(runs(app)).toHaveLength(10)
    await tap(run(app, 10), 'Modules', '3')
    await tap(app, 'Double day', 'Double day')
    expect(runs(app)).toHaveLength(5)
    expect(total(app)).toEqual(['0 modules'])
    await tap(app, 'Double day', 'Double day')
    expect(total(app)).toEqual(['3 modules'])
    await tap(run(app, 7), 'Boss', 'Indivilia')
    for (const n of [8, 9]) await tap(run(app, n), 'Boss', 'Kraken')
    await gear(app, 7, 'Torso', 'Pilgrim', 'Supporter')

    expect(text(saveButton(app))).toBe('Save 10 runs for 20 Dec 2026')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 10 runs.')
    expect(text(app)).toContain('Saved 1 gear piece.')
    const landed = (await logged(api, ANOMALY_TAB)).slice(1)
    expect(landed).toHaveLength(10)
    expect(landed[0]).toEqual([TODAY, 'Kraken', '9', 'TRUE', '0', '', '', 'Modules'])
    expect(landed[6]).toEqual([
      TODAY,
      'Indivilia',
      '9',
      'TRUE',
      '0',
      'Supporter',
      'Pilgrim',
      'Torso',
    ])
    expect(landed[9]).toEqual([TODAY, 'Kraken', '9', 'TRUE', '3', '', '', 'Modules'])
    expect(await logged(api, GEAR_TAB)).toEqual([
      [TODAY, 'Anomaly Interception', 'Supporter', 'Pilgrim', 'Torso'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Anomaly', "'Anomaly'!A3:I12, 'Gear'!A2:E2", '11'],
    ])
  })

  it('folds a picked piece to a line that opens again', async () => {
    seed(ULTRA)
    const app = await open()
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    const folded = 'Edit gear: Tetra Defender Helmet'
    await vi.waitFor(() => button(run(app, 1), folded))
    expect(run(app, 1).find('[aria-label="Helmet class"]').exists()).toBe(false)
    await press(run(app, 1), folded)
    expect(group(run(app, 1), 'Helmet class').get('[aria-pressed=true]').attributes('title')).toBe(
      'Defender',
    )
    await tap(run(app, 1), 'Helmet class', 'Supporter')
    await vi.waitFor(() => button(run(app, 1), 'Edit gear: Tetra Supporter Helmet'))
  })

  it('asks for the gear again when the boss changes, but not when the stage does', async () => {
    seed(ULTRA)
    const app = await open()
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    await tap(run(app, 1), 'Stage', '8')
    await tap(run(app, 1), 'Boss', 'Ultra')
    expect(total(app)).toEqual(['0 modules', 'Tetra Defender Helmet, 1', '4 to pick'])

    await tap(run(app, 1), 'Boss', 'Harvester')
    expect(total(app)).toEqual(['0 modules', '5 to pick'])
    expect(text(app)).toContain('Pick the gear for run 1 ›')
    // Half a pick goes too: one tap must not make a piece out of the last boss's manufacturer.
    await tap(run(app, 1), 'Boots manufacturer', 'Tetra')
    await tap(run(app, 1), 'Boss', 'Indivilia')
    await tap(run(app, 1), 'Torso class', 'Attacker')
    expect(total(app)).toEqual(['0 modules', '5 to pick'])
    await tap(run(app, 1), 'Torso manufacturer', 'Pilgrim')
    expect(total(app)).toEqual(['0 modules', 'Pilgrim Attacker Torso, 1', '4 to pick'])
  })

  it('gives the last pick a beat before it folds', async () => {
    reduceMotion(false)
    seed(ULTRA)
    const app = await open()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    await vi.advanceTimersByTimeAsync(600)
    group(run(app, 1), 'Helmet class')
    await vi.advanceTimersByTimeAsync(100)
    button(run(app, 1), 'Edit gear: Tetra Defender Helmet')
  })

  it('leads to the first run without its gear, then to the receipt', async () => {
    seed(ULTRA)
    const app = await open()
    const seen: Element[] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
      how?: boolean | ScrollIntoViewOptions,
    ) {
      // Never smooth under reduced motion.
      expect(how).toEqual({ block: 'nearest', behavior: 'auto' })
      seen.push(this)
    })
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    // Finishing a run brings the next one up.
    await vi.waitFor(() => expect(seen).toEqual([run(app, 2).element]))
    await press(app, 'Pick the gear for run 2 ›')
    expect(seen).toEqual([run(app, 2).element, run(app, 2).element])

    await tap(run(app, 2), 'Boss', 'Kraken')
    await vi.waitFor(() => expect(canSave(app)).toBe(true))
    seen.length = 0
    // A run that loses its gear is the one under the thumb already.
    await tap(run(app, 5), 'Boss', 'Ultra')
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(seen).toEqual([])

    await tap(run(app, 5), 'Boss', 'Kraken')
    await saveButton(app).trigger('click')
    await says(app, 'Saved 5 runs.')
    await vi.waitFor(() => expect(seen.map((e) => e.getAttribute('role'))).toEqual(['status']))
  })

  it('keeps a draft while another day is looked up', async () => {
    seed(ULTRA)
    const app = await open()
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    await press(run(app, 1), 'Add note')
    await run(app, 1).get('[aria-label=Note]').setValue('lucky')
    await field(app, 'Date').setValue(YESTERDAY)
    await vi.waitFor(() => loggedRuns(app))
    await field(app, 'Date').setValue(TODAY)
    await vi.waitFor(() => expect(runs(app)).toHaveLength(5))
    expect(run(app, 1).get<HTMLInputElement>('[aria-label=Note]').element.value).toBe('lucky')
    const kept = group(run(app, 1), 'Helmet class').get('[aria-pressed=true]')
    expect(kept.attributes('aria-label')).toBe('Defender')
    expect(total(app)).toContain('Tetra Defender Helmet, 1')
  })
})

describe('a cleared date', () => {
  it('asks for a date, and saves nothing without one', async () => {
    // A row without a date is not a logged day.
    seed({ ...KRAKEN, date: '' }, KRAKEN)
    const app = await open()
    await field(app, 'Date').setValue('')
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(canSave(app)).toBe(false)
    expect(text(app.get('.savebar'))).toBe('Pick a date to save.Save 5 runs')
    await field(app, 'Date').setValue(TODAY)
    expect(canSave(app)).toBe(true)
    expect(text(app.get('.savebar'))).toBe('Save 5 runs for 20 Dec 2026')
  })

  it('offers no next day', async () => {
    seed({ ...KRAKEN, date: TODAY })
    const app = await open()
    button(app, 'Log the next day')
    await field(app, 'Date').setValue('')
    expect(text(app)).not.toContain('Log the next day')
  })
})

describe('a logged day', () => {
  it('shows its runs, and leads on to the next day', async () => {
    seed(
      { ...KRAKEN, date: TODAY, modules: 1, '': 'first try' },
      { ...ULTRA, date: TODAY },
      { ...ULTRA, date: TODAY, dropped: false, modules: 0, class: '', manufacturer: '' },
    )
    const app = await open()
    expect(loggedRuns(app).findAll('ol > li').map(text)).toEqual([
      '1Run×11 moduleKrakenStage 9first try',
      '2Run×11 moduleTetra Attacker HelmetUltraStage 7',
      '3Run×00 modulesUltraStage 7No drop',
    ])
    expect(total(app)).toEqual(['2 modules', 'Tetra Attacker Helmet, 1'])
    expect(app.find('.btn-save').exists()).toBe(false)
    expect(note(app, 'Day').find('button').exists()).toBe(false)

    await press(app, 'Log the next day')
    await vi.waitFor(() => expect(runs(app)).toHaveLength(5))
    expect(field(app, 'Date').element.value).toBe('2026-12-21')
    expect(text(saveButton(app))).toBe('Save 5 runs for 21 Dec 2026')
  })

  it('shows as logged when the date is set to it', async () => {
    seed(KRAKEN)
    const app = await open()
    expect(runs(app)).toHaveLength(5)
    await field(app, 'Date').setValue(YESTERDAY)
    await vi.waitFor(() => expect(loggedRuns(app).findAll('ol > li')).toHaveLength(1))
  })
})

it('shows a logged boss it has no picture of', async () => {
  seed({ ...KRAKEN, date: TODAY }, { ...KRAKEN, date: TODAY, boss: 'Alteisen' })
  const app = await open()
  const lines = loggedRuns(app).findAll('ol > li')
  expect(text(lines[1])).toContain('Alteisen')
  // The module rock is always there.
  expect(lines.map((li) => li.findAll('img').length)).toEqual([2, 1])
})

describe('a screenshot', () => {
  it('fills the module counts and double day, and nothing else', async () => {
    const api = seed(ULTRA)
    const app = await open()
    await gear(app, 1, 'Helmet', 'Tetra', 'Defender')
    await press(app, 'Read a screenshot')
    const dialog = app.get<HTMLDialogElement>('dialog')
    expect(dialog.element.open).toBe(true)
    const input = dialog.get<HTMLInputElement>('input[type=file]')
    await choose(
      input,
      picture({ width: 1920, height: 1080, data: new Uint8Array(1920 * 1080 * 4) }),
    )
    await says(dialog, 'not recognised')
    expect(modules(app)).toEqual(['0', '0', '0', '0', '0'])

    await choose(input, picture(frame('2026-12-13')))
    await vi.waitFor(() => expect(dialog.element.open).toBe(false))
    expect(modules(app)).toEqual(['2', '1', '0', '1', '1', '0', '2', '0', '3', '0'])
    expect(group(app, 'Double day').get('button').attributes('aria-pressed')).toBe('true')
    expect(total(app)).toEqual(['10 modules', 'Tetra Defender Helmet, 1', '9 to pick'])
    // It only fills the form: the runs still follow the boss set on an earlier one.
    await tap(run(app, 2), 'Boss', 'Kraken')
    expect(summary(run(app, 10))).toContain('Kraken')
    expect(await logged(api, ANOMALY_TAB)).toHaveLength(1)
  })
})

describe('when the sheet fails', () => {
  it('says so and tries again', async () => {
    const api = seed(ULTRA)
    useSheetsApi({ ...api, getValues: () => Promise.reject(new Error('Google is away.')) })
    const app = await open()
    expect(text(app.get('[role=alert]'))).toBe('Google is away.')
    expect(runs(app)).toHaveLength(0)
    expect(app.find('.btn-save').exists()).toBe(false)

    useSheetsApi(api)
    await press(app, 'Try again')
    await vi.waitFor(() => expect(runs(app)).toHaveLength(5))
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('keeps the runs of a save that failed', async () => {
    const api = seed(KRAKEN)
    const app = await open()
    await tap(run(app, 2), 'Modules', '3')
    useSheetsApi({
      ...api,
      batchUpdateValues: () => Promise.reject(new Error('Google said no.')),
    })
    await saveButton(app).trigger('click')
    expect(text(saveButton(app))).toBe('Saving…')
    await says(app, 'Google said no.')
    expect(modules(app)).toEqual(['0', '3', '0', '0', '0'])
    expect(await logged(api, ANOMALY_TAB)).toHaveLength(1)
    expect(await logged(api, AUDIT_TAB)).toEqual([])

    useSheetsApi(api)
    await press(app, 'Try again: Save 5 runs for 20 Dec 2026')
    await says(app, 'Saved 5 runs.')
    expect((await logged(api, ANOMALY_TAB)).slice(1).map((r) => r[4])).toEqual([
      '0',
      '3',
      '0',
      '0',
      '0',
    ])
  })

  it('starts over when the sheet fails right after a save', async () => {
    const api = seed(ULTRA)
    const app = await open()
    for (const n of [1, 2, 3, 4, 5]) await gear(app, n, 'Helmet', 'Tetra', 'Defender')
    await vi.waitFor(() => button(run(app, 5), 'Edit gear: Tetra Defender Helmet'))
    let down = false
    useSheetsApi({
      ...api,
      batchUpdateValues: async (...args) => {
        const done = await api.batchUpdateValues(...args)
        down = true
        return done
      },
      getValues: (...args) =>
        down ? Promise.reject(new Error('Google is away.')) : api.getValues(...args),
    })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    expect(text(app)).toContain('Saved 5 runs.')
    expect(total(app)).toEqual(['0 modules', '5 to pick'])
    expect(canSave(app)).toBe(false)
    // One half of a piece is not taken from the run before the save.
    await tap(run(app, 1), 'Helmet class', 'Attacker')
    expect(total(app)).toEqual(['0 modules', '5 to pick'])
    expect(await logged(api, ANOMALY_TAB)).toHaveLength(6)
  })

  it('does not log a day twice when it could not be read after its save', async () => {
    const api = seed(KRAKEN)
    const app = await open()
    let down = false
    useSheetsApi({
      ...api,
      batchUpdateValues: async (...args) => {
        const done = await api.batchUpdateValues(...args)
        down = true
        return done
      },
      getValues: (...args) =>
        down ? Promise.reject(new Error('Google is away.')) : api.getValues(...args),
    })
    await saveButton(app).trigger('click')
    await says(app, 'Google is away.')
    expect(canSave(app)).toBe(false)
    expect(text(saveButton(app))).toBe('Save 5 runs for 20 Dec 2026')
    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => expect(loggedRuns(app).findAll('ol > li')).toHaveLength(5))
    expect(await logged(api, ANOMALY_TAB)).toHaveLength(6)
    expect(await logged(api, AUDIT_TAB)).toHaveLength(1)
  })

  it('does not log a day that another device logged meanwhile', async () => {
    const api = seed(KRAKEN)
    const app = await open()
    await api.batchUpdateValues(ANOMALY_TAB.spreadsheetId, [
      { range: "'Anomaly'!A3:E3", rows: [[TODAY, 'Kraken', 9, true, 2]] },
    ])
    await saveButton(app).trigger('click')
    await vi.waitFor(() => expect(loggedRuns(app).findAll('ol > li')).toHaveLength(1))
    expect(await logged(api, ANOMALY_TAB)).toHaveLength(2)
    expect(await logged(api, AUDIT_TAB)).toEqual([])
    expect(text(loggedRuns(app).get('[role=alert]'))).toBe(
      'Already logged for 2026-12-20, so nothing was saved.',
    )
    // The message goes with its day.
    await press(app, 'Log the next day')
    await vi.waitFor(() => expect(runs(app)).toHaveLength(5))
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(text(saveButton(app))).toBe('Save 5 runs for 21 Dec 2026')
  })

  it('shows no runs of another day for one it cannot read, and reads it again', async () => {
    const api = seed({ ...KRAKEN, date: TODAY })
    const app = await open()
    useSheetsApi({ ...api, getValues: () => Promise.reject(new Error('Google is away.')) })
    await press(app, 'Log the next day')
    await says(app, 'Google is away.')
    expect(app.find('section[aria-label="Logged runs"]').exists()).toBe(false)
    expect(canSave(app)).toBe(false)
    await tap(run(app, 2), 'Modules', '3')

    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => expect(canSave(app)).toBe(true))
    expect(modules(app)).toEqual(['0', '3', '0', '0', '0'])

    // Another day that can be read clears the error too.
    useSheetsApi({ ...api, getValues: () => Promise.reject(new Error('Google is away.')) })
    await field(app, 'Date').setValue('2026-12-22')
    await says(app, 'Google is away.')
    useSheetsApi(api)
    await field(app, 'Date').setValue('2026-12-23')
    await vi.waitFor(() => expect(canSave(app)).toBe(true))
    expect(app.find('[role=alert]').exists()).toBe(false)
  })
})
