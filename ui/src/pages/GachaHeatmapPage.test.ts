import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { EVENT_TAB, MOLD_TAB, ORDINARY_TAB, SOCIAL_TAB } from '@/config/sheets'
import { router } from '@/router'
import { useSheetsApi } from '@/stores/authStore'
import { button, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { away, fillSheet, rows } from '@/testing/sheet'

// A Sunday.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T05:00:00Z') })
})
afterEach(() => void vi.useRealTimers())

type Rows = Record<string, string | number>[]
type Logged = Partial<Record<'social' | 'event' | 'ordinary' | 'mold', Rows>>
const seed = ({ social = [], event = [], ordinary = [], mold = [] }: Logged) =>
  fillSheet(
    rows(SOCIAL_TAB, ...social),
    rows(EVENT_TAB, ...event),
    rows(ORDINARY_TAB, ...ordinary),
    rows(MOLD_TAB, ...mold),
  )
/** 230 pulls with 11 SSRs. Only Monday and Tuesday have the 100 it takes to compare them. */
const LOGGED = {
  social: [{ date: '2026-12-14', pulls: 100, totalSsr: 8 }],
  event: [
    { date: '2026-12-14', pulls: 20, totalSsr: 0 },
    { date: '2026-12-15', pulls: 100, totalSsr: 2 },
  ],
  ordinary: [{ date: '2025-03-05', pulls: 10, totalSsr: 1 }],
  mold: [
    { date: '2026-12-14', moldType: 'HQ Mold', pulls: 30, totalSsr: 20 },
    { date: '2026-12-15', moldType: 'Purple Mold', pulls: 30, totalSsr: 6 },
    { date: '2026-12-16', moldType: 'HQ Perfect Mold', pulls: 2, totalSsr: 2 },
    { date: '2026-12-17', moldType: 'Pilgrim Mold', pulls: 1, totalSsr: 1 },
  ],
}
const shown = (app: App) => vi.waitFor(() => group(app, 'Days'))
async function open(logged: Logged = LOGGED) {
  const api = seed(logged)
  const app = await openApp('/stats/heatmap')
  await shown(app)
  return { api, app }
}

const days = (app: App) => group(app, 'Days').findAll('button')
/** A day's button, by the date its name starts with. */
function day(app: App, date: string) {
  const found = days(app).find((d) => d.attributes('aria-label')!.startsWith(`${date} ·`))
  if (!found) throw new Error(`No day ${date}`)
  return found
}
const name = (app: App, date: string) => day(app, date).attributes('aria-label')
const pressed = (app: App) =>
  days(app)
    .filter((d) => d.attributes('aria-pressed') === 'true')
    .map((d) => d.attributes('aria-label')!.split(' ·')[0])
const notes = (app: App) => app.findAll('main section.note')
/** The note of the picked day, which sits between the grid and the weekdays. */
const details = (app: App) => (notes(app).length === 3 ? text(notes(app)[1]) : null)
const weekdays = (app: App) => notes(app).at(-1)!
const lines = (app: App) => weekdays(app).findAll('li').map(text)
const picked = (app: App, label: string) =>
  group(app, label)
    .findAll('button')
    .filter((b) => b.attributes('aria-pressed') === 'true')
    .map(text)

describe('the year', () => {
  it('has a button for each day up to today, with its counts', async () => {
    seed(LOGGED)
    const app = await openApp('/stats/heatmap')
    expect(text(app.get('main'))).toContain('Loading…')
    await shown(app)
    expect(text(group(app, 'Year'))).toBe('Year 2026')
    expect(days(app)).toHaveLength(354)
    expect(text(notes(app)[0])).toContain('JanFebMarAprMayJunJulAugSepOctNovDec')
    expect(days(app)[0].attributes('aria-label')).toBe('Thu 1 Jan 2026 · 0 pulls · 0 SSR')
    expect(name(app, 'Mon 14 Dec 2026')).toBe('Mon 14 Dec 2026 · 120 pulls · 8 SSR · 6.67%')
    expect(name(app, 'Sun 20 Dec 2026')).toBe('Sun 20 Dec 2026 · 0 pulls · 0 SSR')
  })

  it('can be another one, which puts the picked day down', async () => {
    const { app } = await open()
    await day(app, 'Mon 14 Dec 2026').trigger('click')
    expect(button(app, 'Next year').element.disabled).toBe(true)
    await press(app, 'Previous year')
    expect(text(group(app, 'Year'))).toBe('Year 2025')
    expect(button(app, 'Previous year').element.disabled).toBe(true)
    expect(days(app)).toHaveLength(365)
    expect(name(app, 'Wed 5 Mar 2025')).toBe('Wed 5 Mar 2025 · 10 pulls · 1 SSR · 10.00%')
    expect(details(app)).toBeNull()
    // The weekdays still count every year.
    expect(text(weekdays(app))).toContain('Overall · 230 pulls · 11 SSR · 4.78%')
    // A source without that year shows its own newest one.
    await press(group(app, 'Source'), 'Event')
    await vi.waitFor(() => expect(name(app, 'Mon 14 Dec 2026')).toContain(' 20 pulls'))
    await press(group(app, 'Source'), 'All')
    await vi.waitFor(() => expect(text(group(app, 'Year'))).toBe('Year 2025'))
    await press(app, 'Next year')
    expect(text(group(app, 'Year'))).toBe('Year 2026')
    expect(pressed(app)).toEqual([])
  })

  it('has nothing to step through when it is the only one', async () => {
    const { app } = await open({ social: LOGGED.social })
    expect(app.find('[aria-label="Previous year"]').exists()).toBe(false)
    expect(text(app.get('main'))).toContain('2026')
  })
})

describe('a view', () => {
  it('counts pulls from one source', async () => {
    const { api, app } = await open()
    expect(text(app.get('main'))).toContain('Green beats the overall rate, orange trails it')
    const batchGetValues = vi.fn(api.batchGetValues)
    useSheetsApi({ ...api, batchGetValues })
    expect(picked(app, 'Source')).toEqual(['All'])
    await press(group(app, 'Source'), 'Event')
    await vi.waitFor(() =>
      expect(name(app, 'Mon 14 Dec 2026')).toBe('Mon 14 Dec 2026 · 20 pulls · 0 SSR · 0.00%'),
    )
    expect(picked(app, 'Source')).toEqual(['Event'])
    expect(batchGetValues).not.toHaveBeenCalled()
  })

  it('counts molds against their odds, and leaves out Perfect ones', async () => {
    const { app } = await open()
    await press(group(app, 'Source'), 'Event')
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() =>
      expect(name(app, 'Mon 14 Dec 2026')).toBe(
        'Mon 14 Dec 2026 · 30 molds · 20 SSR · 18.3 expected · +1.7',
      ),
    )
    expect(text(app.get('main'))).toContain('Green beats the odds, orange trails them')
    // The source picked before is no mold type.
    expect(picked(app, 'Mold type')).toEqual(['All'])
    expect(name(app, 'Tue 15 Dec 2026')).toContain('6.3 expected · −0.3')
    expect(name(app, 'Wed 16 Dec 2026')).toBe(
      'Wed 16 Dec 2026 · 0 molds · 0 SSR · 0.0 expected · +0.0',
    )
    expect(text(weekdays(app))).toContain('Overall · 61 molds · 27 SSR · 25.1 expected')
    await press(group(app, 'Mold type'), 'Purple')
    await vi.waitFor(() => expect(name(app, 'Mon 14 Dec 2026')).toContain(' 0 molds'))
    expect(name(app, 'Tue 15 Dec 2026')).toContain(' 30 molds')
  })

  it('is still picked when the page is opened again', async () => {
    const { app } = await open()
    await press(group(app, 'View'), 'Molds')
    await press(group(app, 'Mold type'), 'HQ')
    await router.push('/stats')
    await router.push('/stats/heatmap')
    await shown(app)
    expect(picked(app, 'View')).toEqual(['Molds'])
    expect(picked(app, 'Mold type')).toEqual(['HQ'])
  })

  it('can have nothing logged', async () => {
    const { app } = await open({ social: LOGGED.social })
    await press(group(app, 'Source'), 'Ordinary')
    await says(app, 'Nothing logged')
    expect(app.find('[aria-label=Days]').exists()).toBe(false)
    await press(group(app, 'Source'), 'All')
    await shown(app)
    expect(text(app.get('main'))).not.toContain('Nothing logged')
  })
})

describe('a day', () => {
  it('shows its counts when it is tapped, until it is tapped again', async () => {
    const { app } = await open()
    expect(text(app.get('main'))).toContain('Tap a day for its counts.')
    await day(app, 'Mon 14 Dec 2026').trigger('click')
    expect(pressed(app)).toEqual(['Mon 14 Dec 2026'])
    expect(details(app)).toBe(
      'Mon 14 Dec 2026pulls120SSR8rate6.67%+1.88 pts against the overall rate',
    )
    expect(text(app.get('main'))).not.toContain('Tap a day for its counts.')
    await day(app, 'Tue 15 Dec 2026').trigger('click')
    expect(pressed(app)).toEqual(['Tue 15 Dec 2026'])
    expect(details(app)).toContain('−2.78 pts against the overall rate')
    await day(app, 'Tue 15 Dec 2026').trigger('click')
    expect(pressed(app)).toEqual([])
    expect(details(app)).toBeNull()
  })

  it('stays picked in another view', async () => {
    const { app } = await open()
    await day(app, 'Wed 16 Dec 2026').trigger('click')
    expect(details(app)).toBe('Wed 16 Dec 2026pulls0SSR0rate–')
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() => expect(details(app)).toBe('Wed 16 Dec 2026molds0SSR0expected0.0'))
    await day(app, 'Mon 14 Dec 2026').trigger('click')
    expect(details(app)).toBe('Mon 14 Dec 2026molds30SSR20expected18.3+1.7 SSR against the odds')
  })

  it('counts a single pull or mold as one', async () => {
    const { app } = await open({
      social: [{ date: '2026-12-14', pulls: 1, totalSsr: 0 }],
      mold: LOGGED.mold,
    })
    expect(name(app, 'Mon 14 Dec 2026')).toBe('Mon 14 Dec 2026 · 1 pull · 0 SSR · 0.00%')
    await day(app, 'Mon 14 Dec 2026').trigger('click')
    expect(details(app)).toContain('pull1SSR0')
    expect(text(weekdays(app))).toContain('Overall · 1 pull · 0 SSR')
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() => expect(name(app, 'Thu 17 Dec 2026')).toContain('· 1 mold · 1 SSR'))
  })

  it('is the way in for the keyboard once it is picked', async () => {
    const { app } = await open()
    // Safari doesn't focus a button that is tapped.
    await day(app, 'Tue 15 Dec 2026').trigger('click')
    expect(day(app, 'Tue 15 Dec 2026').attributes('tabindex')).toBe('0')
    expect(day(app, 'Sun 20 Dec 2026').attributes('tabindex')).toBe('-1')
  })

  it('is reached and picked by keyboard', async () => {
    const { app } = await open()
    const stops = () =>
      days(app)
        .filter((d) => d.attributes('tabindex') === '0')
        .map((d) => d.attributes('aria-label')!.split(' ·')[0])
    const focused = () => document.activeElement?.getAttribute('aria-label')?.split(' ·')[0]
    const key = async (k: string) => {
      const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
      document.activeElement!.dispatchEvent(e)
      await app.vm.$nextTick()
      return e.defaultPrevented
    }
    expect(stops()).toEqual(['Sun 20 Dec 2026'])
    day(app, 'Sun 20 Dec 2026').element.focus()
    expect(await key('ArrowDown')).toBe(true)
    expect(focused()).toBe('Sun 20 Dec 2026')
    await key('ArrowLeft')
    expect(focused()).toBe('Sun 13 Dec 2026')
    await key('ArrowDown')
    expect(focused()).toBe('Mon 14 Dec 2026')
    await key('ArrowRight')
    expect(focused()).toBe('Mon 14 Dec 2026')
    await key('ArrowUp')
    await key('ArrowRight')
    expect(focused()).toBe('Sun 20 Dec 2026')
    await key('ArrowLeft')
    // Moving picks nothing, and leaves one way in: where the focus was, even beside a picked day.
    expect(pressed(app)).toEqual([])
    expect(stops()).toEqual(['Sun 13 Dec 2026'])
    await day(app, 'Tue 15 Dec 2026').trigger('click')
    expect(stops()).toEqual(['Sun 13 Dec 2026'])
    // The browser's own keys are left alone.
    expect(await key('Enter')).toBe(false)
    expect(await key(' ')).toBe(false)
    expect(await key('Tab')).toBe(false)

    await press(app, 'Previous year')
    expect(stops()).toEqual(['Wed 31 Dec 2025'])
    day(app, 'Wed 1 Jan 2025').element.focus()
    await key('ArrowUp')
    await key('ArrowLeft')
    expect(focused()).toBe('Wed 1 Jan 2025')
  })
})

describe('the weekdays', () => {
  it('name the luckiest one, beside those with too little to compare', async () => {
    const { app } = await open()
    expect(text(weekdays(app))).toMatch(/^Luckiest dayMonOverall · 230 pulls · 11 SSR · 4\.78%/)
    expect(lines(app)).toEqual([
      'Mon+1.88 pts120 pulls · 8 SSR · 6.67%',
      'Tue−2.78 pts100 pulls · 2 SSR · 2.00%',
      'Wedunder 100 pulls10 pulls · 1 SSR · 10.00%',
      'Thuunder 100 pulls0 pulls · 0 SSR · –',
      'Friunder 100 pulls0 pulls · 0 SSR · –',
      'Satunder 100 pulls0 pulls · 0 SSR · –',
      'Sununder 100 pulls0 pulls · 0 SSR · –',
    ])
  })

  it('compare molds with their odds', async () => {
    const { app } = await open()
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() =>
      expect(lines(app).slice(0, 4)).toEqual([
        'Mon+1.730 molds · 20 SSR · 18.3 expected',
        'Tue−0.330 molds · 6 SSR · 6.3 expected',
        'Wedunder 30 molds0 molds · 0 SSR · 0.0 expected',
        'Thuunder 30 molds1 mold · 1 SSR · 0.5 expected',
      ]),
    )
    expect(text(weekdays(app))).toMatch(/^Luckiest dayMon/)
  })

  it('name every one that ties', async () => {
    const { app } = await open({
      social: [
        { date: '2026-12-14', pulls: 100, totalSsr: 5 },
        { date: '2026-12-15', pulls: 100, totalSsr: 5 },
        { date: '2026-12-16', pulls: 100, totalSsr: 1 },
      ],
    })
    expect(text(weekdays(app))).toMatch(/^Luckiest dayMon, TueOverall/)
  })

  it('have no luckiest one when none beats the others', async () => {
    const even = (tab: object) => [
      { date: '2026-12-14', ...tab },
      { date: '2026-12-15', ...tab },
    ]
    const { app } = await open({
      social: even({ pulls: 100, totalSsr: 4 }),
      mold: even({ moldType: 'Purple Mold', pulls: 30, totalSsr: 1 }),
    })
    expect(text(weekdays(app))).toMatch(/^No weekday beats the rate yet/)
    expect(lines(app)).toHaveLength(7)
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() => expect(text(weekdays(app))).toMatch(/^No weekday beats the odds yet/))
  })

  it('are not compared while too few have enough', async () => {
    const { app } = await open({
      social: LOGGED.social,
      ordinary: LOGGED.ordinary,
      mold: LOGGED.mold.slice(3),
    })
    expect(text(weekdays(app))).toBe(
      'Too few pulls to call a lucky dayOnly Mon has 100 pulls so far.Overall · 110 pulls · 9 SSR · 8.18%',
    )
    await press(group(app, 'Source'), 'Ordinary')
    await vi.waitFor(() =>
      expect(text(weekdays(app))).toContain('Most so far: Wed, 10 of 100 pulls.'),
    )
    await press(group(app, 'View'), 'Molds')
    await vi.waitFor(() =>
      expect(text(weekdays(app))).toContain(
        'Too few molds to call a lucky dayMost so far: Thu, 1 of 30 molds.',
      ),
    )
  })
})

it('starts at the end of the year, where the latest days are', async () => {
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1700)
  const { app } = await open()
  const scroller = () => group(app, 'Days').element.parentElement!
  await vi.waitFor(() => expect(scroller().scrollLeft).toBe(1700))
  await press(app, 'Previous year')
  await vi.waitFor(() => expect(scroller().scrollLeft).toBe(1700))
})

it('says when nothing at all is logged', async () => {
  seed({})
  const app = await openApp('/stats/heatmap')
  await says(app, 'Nothing logged')
  expect(app.findAll('main section.note')).toHaveLength(0)
})

it('says that the sheet cannot be read, and tries again', async () => {
  const api = seed(LOGGED)
  useSheetsApi({ ...api, batchGetValues: away })
  const app = await openApp('/stats/heatmap')
  await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toContain('⚠️Google is away.'))
  useSheetsApi(api)
  await press(app, 'Retry')
  expect(text(app.get('main'))).toContain('Loading…')
  await shown(app)
  expect(app.find('[role=alert]').exists()).toBe(false)
})
