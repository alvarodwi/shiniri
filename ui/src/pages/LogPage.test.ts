import { describe, expect, it, vi } from 'vitest'

import { SPREADSHEETS } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { useSheetsApi } from '@/stores/authStore'
import { button, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { scroll, stack } from '@/testing/browser'
import { away, failing, fillSheet, rows } from '@/testing/sheet'

const [JOURNAL, GACHA] = SPREADSHEETS.map((s) => s.audit)
const saved = (savedAt: string, form: string, ranges = `'${form}'!A2:E2`, count = 1) => ({
  savedAt,
  form,
  ranges,
  rows: count,
})
/** Oldest first, as the sheet has them. */
const FEW = rows(
  JOURNAL,
  saved('2026-12-18 21:30:00', 'Gear'),
  saved('2026-12-20 08:05:00', 'cli-union-raid', "'UnionRaid'!A2:H4", 3),
  saved('2026-12-20 19:00:00', 'Anomaly', "'Anomaly'!A2:I6", 5),
)
const PULLS = rows(GACHA, saved('2026-12-19 12:00:00', 'Social'))

const SAVE = 'main ol li'
const saves = (app: App) => app.findAll(SAVE).map(text)
const days = (app: App) => app.findAll('main h3').map(text)
const shows = (app: App, n: number) => vi.waitFor(() => expect(saves(app)).toHaveLength(n))
const filter = (app: App) => app.get<HTMLSelectElement>('main select')
const offered = (app: App, name: string) =>
  app.findAll(`main optgroup[label="${name}"] option`).map(text)
/** The sheet, but not so fast that what the page says meanwhile is gone before it can be read. */
const slow = (api: SheetsApi): SheetsApi => ({
  ...api,
  getValues: async (...asked) => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    return api.getValues(...asked)
  },
})
const alert = (app: App) => vi.waitFor(() => app.get('[role=alert]'))

async function openLog(...tabs: Parameters<typeof fillSheet>) {
  const api = fillSheet(...tabs)
  const app = await openApp('/info/log')
  await vi.waitFor(() => expect(app.get('main').attributes('aria-busy')).toBe('false'))
  return { api, app }
}

/** 45 saves on Journal, of which only the first is a Gear one. Too long for one screen. */
const LONG = rows(
  JOURNAL,
  ...Array.from({ length: 45 }, (_, i) =>
    saved(`2026-11-20 10:${String(i).padStart(2, '0')}:00`, i ? 'Anomaly' : 'Gear'),
  ),
)
async function openLongLog() {
  stack(SAVE, 100)
  const opened = await openLog(LONG)
  await shows(opened.app, 20)
  return opened
}

describe('the saves', () => {
  it('are listed by day, newest first, with what was written', async () => {
    fillSheet(FEW)
    const app = await openApp('/info/log')
    await vi.waitFor(() => expect(app.get('main').attributes('aria-busy')).toBe('true'))
    expect(button(app, 'Reading…').element.disabled).toBe(true)
    expect(text(app.get('main [aria-live]'))).toBe('Reading the Journal audit log')
    const panel = app.get('[role=tabpanel]')
    expect(text(panel)).not.toMatch(/No saves yet|Reading/)
    expect(panel.attributes('aria-labelledby')).toBe(
      app.get('[role=tab][aria-selected=true]').attributes('id'),
    )
    await shows(app, 3)
    expect(days(app)).toEqual(['— Sun, 20 Dec 2026 —', '— Fri, 18 Dec 2026 —'])
    expect(saves(app)).toEqual([
      "Anomaly19:005 rows · 'Anomaly'!A2:I6",
      "union-raid08:05CLI · 3 rows · 'UnionRaid'!A2:H4",
      "Gear21:301 row · 'Gear'!A2:E2",
    ])
    expect(app.get('main li time').attributes('datetime')).toBe('2026-12-20 19:00:00')
    expect(text(app)).toContain('End of the log.')
    expect(text(app.get('main [aria-live]'))).toBe('')
    expect(button(app, 'Refresh').element.disabled).toBe(false)
  })

  it('of one day are together on every day', async () => {
    const { app } = await openLog(
      rows(JOURNAL, ...['18', '18', '19', '19'].map((d) => saved(`2026-12-${d} 10:00:00`, 'Gear'))),
    )
    expect(days(app)).toEqual(['— Sat, 19 Dec 2026 —', '— Fri, 18 Dec 2026 —'])
  })

  it('show a time typed by hand as it was typed', async () => {
    const { app } = await openLog(rows(JOURNAL, saved('yesterday', 'Gear')))
    expect(days(app)).toEqual(['— yesterday —'])
    expect(app.get('main li time').text()).toBe('yesterday')
  })

  it('come from the sheet that is open', async () => {
    const { app } = await openLog(FEW, PULLS)
    expect(app.get('[role=tab][aria-selected=true]').text()).toBe('Journal')
    await press(app, 'Gacha')
    expect(app.get('[role=tab][aria-selected=true]').text()).toBe('Gacha')
    await vi.waitFor(() => expect(days(app)).toEqual(['— Sat, 19 Dec 2026 —']))
    expect(saves(app)[0]).toContain('Social')
    await press(app, 'Journal')
    expect(saves(app)).toHaveLength(3)
  })

  it('say when there are none yet', async () => {
    const { app } = await openLog(FEW)
    await press(app, 'Gacha')
    await says(app, 'No saves yet.')
    expect(text(app)).not.toContain('End of the log.')
  })

  it('go on near the bottom, up to the first one', async () => {
    const { api, app } = await openLongLog()
    useSheetsApi(slow(api))
    expect(saves(app)[0]).toContain('10:44')
    expect(text(app)).not.toContain('End of the log.')
    scroll(500)
    await app.vm.$nextTick()
    expect(app.get('main').attributes('aria-busy')).toBe('false')
    scroll(900)
    await app.vm.$nextTick()
    expect(text(app)).toMatch(/Reading…$/)
    await shows(app, 40)
    scroll(2900)
    await shows(app, 45)
    expect(saves(app).at(-1)).toContain('10:00')
    expect(days(app)).toHaveLength(1)
    expect(text(app)).toContain('End of the log.')
  })

  it('go on after the other sheet was opened meanwhile', async () => {
    stack(SAVE, 100)
    const long = (n: number) =>
      Array.from({ length: n }, () => saved('2026-11-20 10:00:00', 'cli-x'))
    const { api, app } = await openLog(rows(JOURNAL, ...long(45)), rows(GACHA, ...long(200)))
    await press(app, 'Gacha')
    await shows(app, 20)
    await press(app, 'Journal')
    useSheetsApi(slow(api))
    // Far enough down that the next saves don't fill the screen either.
    scroll(2900)
    await press(app, 'Gacha')
    await shows(app, 60)
    await press(app, 'Journal')
    expect(saves(app)).toHaveLength(40)
    await shows(app, 45)
  })

  it('go on by themselves while they do not fill the screen', async () => {
    const { app } = await openLog(LONG)
    await shows(app, 45)
  })
})

describe('the filter', () => {
  it('shows one form, and all of them again', async () => {
    const { app } = await openLog(FEW)
    expect(offered(app, 'App')).toEqual(['Anomaly', 'Gear', 'Level', 'SoloRaid'])
    expect(offered(app, 'CLI')).toEqual(['cli-union-raid'])
    expect(() => button(app, 'Show all')).toThrow()
    await filter(app).setValue('Gear')
    expect(saves(app)).toHaveLength(1)
    expect(days(app)).toEqual(['— Fri, 18 Dec 2026 —'])
    await filter(app).setValue('cli-union-raid')
    expect(saves(app)[0]).toContain('CLI')
    await press(app, 'Show all')
    expect(saves(app)).toHaveLength(3)
    expect(filter(app).element.value).toBe('')
  })

  it('says when a form has no saves', async () => {
    const { app } = await openLog(FEW)
    await filter(app).setValue('Level')
    expect(text(app)).toContain('No Level saves.')
    expect(text(app)).not.toContain('End of the log.')
  })

  it('looks further back for a form the first saves do not have', async () => {
    const { app } = await openLongLog()
    await filter(app).setValue('Gear')
    expect(text(app)).toContain('Looking for Gear…')
    await shows(app, 1)
    expect(saves(app)[0]).toContain('10:00')
    expect(text(app)).toContain('End of the log.')
  })

  it('goes on looking when the other sheet was opened meanwhile', async () => {
    stack(SAVE, 100)
    const { app } = await openLog(LONG, PULLS)
    await press(app, 'Gacha')
    await shows(app, 1)
    await press(app, 'Journal')
    await filter(app).setValue('Gear')
    await vi.waitFor(() => expect(app.get('main').attributes('aria-busy')).toBe('true'))
    await press(app, 'Gacha')
    await new Promise((resolve) => setTimeout(resolve, 20))
    await press(app, 'Journal')
    await shows(app, 1)
    expect(saves(app)[0]).toContain('Gear')
  })

  it('is kept for each sheet, also after leaving the page', async () => {
    const { app } = await openLog(FEW, PULLS)
    await filter(app).setValue('Gear')
    await press(app, 'Gacha')
    await shows(app, 1)
    expect(filter(app).element.value).toBe('')
    expect(offered(app, 'App')).toContain('Social')
    expect(app.findAll('optgroup[label=CLI]')).toHaveLength(0)
    await filter(app).setValue('Social')

    await app.get('a[href="#/info/news"]').trigger('click')
    await says(app, 'No notes.')
    await app.get('a[href="#/info/log"]').trigger('click')
    await vi.waitFor(() => expect(filter(app).element.value).toBe('Social'))
    await press(app, 'Journal')
    expect(filter(app).element.value).toBe('Gear')
    expect(saves(app)).toHaveLength(1)
  })
})

describe('reading the log', () => {
  it('says that a read failed, and tries again', async () => {
    const api = fillSheet(FEW, PULLS)
    useSheetsApi(failing(api, 'AuditLog'))
    const app = await openApp('/info/log')
    await alert(app)
    expect(text(app.get('[role=alert]'))).toContain("Couldn't read the audit log.")
    expect(text(app.get('[role=alert]'))).toContain('Google is away.')
    expect(text(app)).not.toContain('No saves yet.')

    useSheetsApi(api)
    // The other sheet is read on its own.
    await press(app, 'Gacha')
    await shows(app, 1)
    expect(app.find('[role=alert]').exists()).toBe(false)
    await press(app, 'Journal')
    await shows(app, 3)
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('reads the open sheet again with Retry', async () => {
    const api = fillSheet(FEW)
    useSheetsApi(failing(api, 'AuditLog'))
    const app = await openApp('/info/log')
    await alert(app)
    useSheetsApi(api)
    await press(app, 'Retry')
    await shows(app, 3)
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('keeps what it has when older saves cannot be read, and waits for Retry', async () => {
    const { api, app } = await openLongLog()
    const getValues = vi.fn<SheetsApi['getValues']>(away)
    useSheetsApi({ ...api, getValues })
    scroll(900)
    await alert(app)
    expect(saves(app)).toHaveLength(20)
    scroll(950)
    await app.vm.$nextTick()
    expect(getValues).toHaveBeenCalledOnce()

    useSheetsApi(api)
    await press(app, 'Retry')
    await shows(app, 40)
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('reads new saves with Refresh, and keeps the old ones on show until then', async () => {
    const { app } = await openLog(FEW, PULLS)
    const api = fillSheet(
      rows(JOURNAL, saved('2026-12-21 09:00:00', 'Level')),
      rows(GACHA, saved('2026-12-21 10:00:00', 'Mold')),
    )
    useSheetsApi(slow(failing(api, 'AuditLog')))
    await press(app, 'Refresh')
    expect(button(app, 'Reading…').element.disabled).toBe(true)
    expect(saves(app)).toHaveLength(3)
    await alert(app)
    expect(saves(app)).toHaveLength(3)

    useSheetsApi(api)
    await press(app, 'Refresh')
    await shows(app, 1)
    expect(saves(app)[0]).toContain('Level')
    await press(app, 'Gacha')
    await vi.waitFor(() => expect(saves(app)[0]).toContain('Mold'))
  })
})
