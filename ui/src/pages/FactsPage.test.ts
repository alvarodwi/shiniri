import { DOMWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ALL_PULLS_TAB,
  NIKKE_DATABASE_TAB,
  ORDINARY_TAB,
  OVERCORE_TAB,
  SPENDING_TAB,
} from '@/config/sheets'
import { router } from '@/router'
import { CATEGORIES, FACTS } from '@/services/stats/facts'
import { useSheetsApi } from '@/stores/authStore'
import { button, field, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { away, costumes, failing, fillSheet, holding, nikkes, rows } from '@/testing/sheet'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T05:00:00Z') })
})
afterEach(() => void vi.useRealTimers())

const bought = (date: string, packageName: string, type: string, idr: number, usd: number) => ({
  date,
  packageName,
  type,
  priceIdr: idr,
  priceUsd: usd,
  platform: 'Apple',
})
/** 1 November and 10 December cost the same. */
const SPENDING = rows(
  SPENDING_TAB,
  bought('2025-06-01', 'Old Album', 'Music Pack', 49000, 2.99),
  bought('2026-11-01', '30-day supply', 'Monthly Pass', 79000, 4.99),
  bought('2026-11-01', 'Rapi Costume', 'Costume', 159000, 9.99),
  bought('2026-12-10', 'Noah Costume', 'Costume', 238000, 14.98),
)
const UNITS = nikkes({ nikke: 'Rapi' }, { nikke: 'Noah' }, { nikke: 'Anis' })
const PULLS = rows(
  ALL_PULLS_TAB,
  { date: '2026-12-01', nikke: 'Rapi', source: 'Social' },
  { date: '2026-12-05', nikke: 'Rapi', source: 'Event' },
  { date: '2026-12-06', nikke: 'Noah', source: 'Social' },
)

/** Makes the next draws land on these shares of their lists, each from 0 up to 1. */
const draws = (...shares: number[]) => {
  const random = vi.spyOn(Math, 'random')
  for (const share of shares) random.mockReturnValueOnce(share)
}
/** The share of all facts that lands on this one. */
const at = (id: string) => (FACTS.findIndex((f) => f.id === id) + 0.5) / FACTS.length

/** Opens Facts on this fact, its filters drawn at these shares of their options. */
async function openOn(id: string, ...filters: number[]) {
  draws(at(id), ...filters)
  const app = await openApp('/stats/random')
  await vi.waitFor(() => expect(text(card(app))).not.toContain('Reading…'))
  return app
}
/** Shuffles to this fact, its filters drawn at these shares, and waits for its answer. */
async function shuffleTo(app: App, id: string, ...filters: number[]) {
  draws(at(id), ...filters)
  await press(app, 'Shuffle')
  await vi.waitFor(() => expect(text(card(app))).not.toContain('Reading…'))
}
const card = (app: App) => app.get('main section[aria-live=polite]')
const title = (app: App) => text(card(app).get('h3'))
const question = (app: App) => text(card(app).get('h3 + p'))
const answer = (app: App) => text(card(app).get('.answer-mark'))
const chip = (app: App, label: string) =>
  card(app)
    .findAll<HTMLButtonElement>('button[data-id]')
    .find((b) => text(b).startsWith(label))!
const chips = (app: App) => card(app).findAll('button[data-id]').map(text)

const body = new DOMWrapper(document.body)
const sheet = () => body.get('[role=dialog]')
const sheets = () => body.findAll('[role=dialog]').map((d) => d.attributes('aria-label'))
const options = (label: string) => group(sheet(), label).findAll('button').map(text)
const focused = () => new DOMWrapper(document.activeElement)
const escape = () => focused().trigger('keydown', { key: 'Escape' })

/** Clicks as a user does, who moves the focus along. */
async function tap(within: Parameters<typeof button>[0], name: string) {
  const b = button(within, name)
  b.element.focus()
  await b.trigger('click')
}
async function pickFact(app: App, category: string, name: string) {
  await tap(app, 'Pick a fact')
  await tap(sheet(), category)
  await tap(sheet(), name)
}
async function openChip(app: App, label: string) {
  chip(app, label).element.focus()
  await chip(app, label).trigger('click')
}
describe('a random fact', () => {
  it('is on the page when it opens, with its filters drawn too', async () => {
    fillSheet(SPENDING)
    draws(at('spending-total'), 0.99, 0)
    const app = await openApp('/stats/random')
    await vi.waitFor(() => expect(text(card(app))).toContain('Reading…'))
    expect(title(app)).toBe('Money spent')
    expect(chips(app)).toEqual([])
    await vi.waitFor(() => expect(answer(app)).toBe('Rp49,000 ($2.99)'))
    expect(question(app)).toBe('How much have I spent on Music Pack?')
    expect(chips(app)).toEqual(['Purchase typeMusic Pack', 'Date rangeany period'])
    expect(sheets()).toEqual([])
  })

  it('makes way for another with Shuffle', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await shuffleTo(app, 'spending-worst-day')
    expect(title(app)).toBe('Priciest day')
    expect(answer(app)).toBe('1 Nov 2026, Rp238,000 ($14.98)')
    expect(() => button(app, 'Randomize every filter')).toThrow()
  })

  it('gives way to a newer one, also when it is read later', async () => {
    const release = holding(fillSheet(SPENDING, rows(ORDINARY_TAB)), 'Ordinary')
    draws(at('ordinary-last-splurge'))
    const app = await openApp('/stats/random')
    await vi.waitFor(() => expect(title(app)).toBe('Since last splurge'))
    draws(at('spending-worst-day'))
    await press(app, 'Shuffle')
    await vi.waitFor(() => expect(answer(app)).toContain('1 Nov 2026'))
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(title(app)).toBe('Priciest day')
  })

  it('gives way to a newer one, also when it fails later', async () => {
    const release = holding(failing(fillSheet(SPENDING), 'Ordinary'), 'Ordinary')
    draws(at('ordinary-last-splurge'))
    const app = await openApp('/stats/random')
    await vi.waitFor(() => expect(title(app)).toBe('Since last splurge'))
    await shuffleTo(app, 'spending-worst-day')
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(title(app)).toBe('Priciest day')
    expect(card(app).find('[role=alert]').exists()).toBe(false)
  })

  it('is a new one on the next visit, also when the last was still being read', async () => {
    const release = holding(fillSheet(SPENDING, rows(ORDINARY_TAB)), 'Ordinary')
    draws(at('ordinary-last-splurge'))
    const app = await openApp('/stats/random')
    await vi.waitFor(() => expect(title(app)).toBe('Since last splurge'))
    await app.get('a[href="#/stats/heatmap"]').trigger('click')
    await vi.waitFor(() => expect(text(app.get('h2'))).not.toContain('Facts'))
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    draws(at('spending-worst-day'))
    await app.get('a[href="#/stats/random"]').trigger('click')
    await vi.waitFor(() => expect(title(app)).toBe('Priciest day'))
  })
})

describe('the head of a card', () => {
  it('names the tabs it reads, and the category unless a tab says it', async () => {
    fillSheet(SPENDING, UNITS, PULLS, costumes({}), rows(OVERCORE_TAB))
    const app = await openOn('spending-worst-day')
    const head = () => text(card(app).get('.running-head'))
    expect(head()).toBe('Spending')
    await shuffleTo(app, 'pulls-every-road')
    expect(head()).toBe('AllPulls · Pulls')
    // The Nikke list is only looked up, so it goes unnamed beside another tab.
    await shuffleTo(app, 'overcore-first', 0)
    expect(head()).toBe('Overcore')
    await shuffleTo(app, 'costume-drought')
    expect(head()).toBe('CostumeDatabase · Database')
  })
})

describe('a fact from the list', () => {
  it('is found by category, then by name', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await tap(app, 'Pick a fact')
    expect(sheets()).toEqual(['Pick a fact'])
    expect(text(sheet().get('h3'))).toBe('Category')
    for (const category of CATEGORIES) button(sheet(), category)
    expect(() => button(sheet(), 'Categories')).toThrow()
    // The page behind stays where it is meanwhile.
    expect(document.documentElement.style.overflow).toBe('hidden')
    await tap(sheet(), 'Database')
    expect(text(sheet().get('h3'))).toBe('Database')
    expect(options('facts')).toContain('Release drought')
    await tap(sheet(), 'Categories')
    expect(text(sheet().get('h3'))).toBe('Category')
    await tap(sheet(), 'Spending')
    expect(options('facts')).not.toContain('Release drought')
    await tap(sheet(), 'Priciest day')
    await vi.waitFor(() => expect(sheets()).toEqual([]))
    expect(title(app)).toBe('Priciest day')
    expect(focused().element).toBe(button(app, 'Pick a fact').element)
  })

  it('can be searched for, and picked with Enter', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await tap(app, 'Pick a fact')
    await tap(sheet(), 'Spending')
    const search = sheet().get('input[type=search]')
    expect(search.attributes('aria-label')).toBe('Search facts')
    await search.setValue('priciest d')
    expect(options('facts')).toEqual(['Priciest day'])
    await search.trigger('keydown', { key: 'Enter' })
    await vi.waitFor(() => expect(title(app)).toBe('Priciest day'))
  })

  it('can be left to chance, category and all', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await tap(app, 'Pick a fact')
    const categories = [...new Set(FACTS.map((f) => f.category))]
    draws((categories.indexOf('Spending') + 0.5) / categories.length)
    await tap(sheet(), 'Random')
    expect(text(sheet().get('h3'))).toBe('Spending')
    const spending = FACTS.filter((f) => f.category === 'Spending')
    const day = spending.findIndex((f) => f.title === 'Priciest day')
    draws((day + 0.5) / spending.length)
    await tap(sheet(), 'Random')
    await vi.waitFor(() => expect(sheets()).toEqual([]))
    expect(title(app)).toBe('Priciest day')
  })

  it('waits in the sheet until it is read', async () => {
    const api = fillSheet(SPENDING, rows(ORDINARY_TAB))
    const app = await openOn('spending-worst-day')
    const release = holding(api, 'Ordinary')
    await pickFact(app, 'Pulls', 'Since last splurge')
    expect(text(sheet())).toContain('Reading…')
    expect(() => button(sheet(), 'Random')).toThrow()
    expect(focused().attributes('role')).toBe('dialog')
    release()
    await vi.waitFor(() => expect(sheets()).toEqual([]))
    expect(title(app)).toBe('Since last splurge')
  })

  it.each([
    ['Escape', () => escape()],
    ['Close', () => tap(sheet(), 'Close')],
    ['a tap beside it', () => body.get('.sheet-scrim').trigger('click')],
  ])('is not picked when %s closes the sheet, at either step', async (_, close) => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    for (const steps of [[], ['Gear']]) {
      await tap(app, 'Pick a fact')
      for (const step of steps) await tap(sheet(), step)
      await close()
      expect(sheets()).toEqual([])
      expect(focused().element).toBe(button(app, 'Pick a fact').element)
    }
    expect(title(app)).toBe('Priciest day')
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('leaves a sheet alone that was opened again while it was read', async () => {
    const api = fillSheet(SPENDING, rows(ORDINARY_TAB))
    const app = await openOn('spending-worst-day')
    const release = holding(api, 'Ordinary')
    await pickFact(app, 'Pulls', 'Since last splurge')
    await tap(sheet(), 'Close')
    await tap(app, 'Pick a fact')
    const close = button(sheet(), 'Close').element
    close.focus()
    release()
    await vi.waitFor(() => button(sheet(), 'Spending'))
    expect(focused().element).toBe(close)
    expect(title(app)).toBe('Since last splurge')
  })

  it('does not ask for its filters over a sheet that was opened again', async () => {
    const api = fillSheet(SPENDING, rows(ORDINARY_TAB))
    const app = await openOn('ordinary-last-splurge')
    const release = holding(api, 'Spending')
    await pickFact(app, 'Spending', 'Money spent')
    await tap(sheet(), 'Close')
    await tap(app, 'Pick a fact')
    release()
    await vi.waitFor(() => button(sheet(), 'Spending'))
    expect(title(app)).toBe('Money spent')
    expect(sheets()).toEqual(['Pick a fact'])
    await tap(sheet(), 'Close')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Purchase type']))
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  it('has its sheet closed by leaving the page', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    await tap(app, 'Pick a fact')
    await router.push('/stats/heatmap')
    await vi.waitFor(() => expect(sheets()).toEqual([]))
    draws(at('spending-worst-day'))
    await router.push('/stats/random')
    await vi.waitFor(() => expect(title(app)).toBe('Priciest day'))
    expect(sheets()).toEqual([])
  })
})

describe('the filters', () => {
  it('open one after another for a picked fact, then answer it', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    await pickFact(app, 'Spending', 'Money spent')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Purchase type']))
    expect(focused().attributes('aria-label')).toBe('Choose Purchase type')
    expect(chips(app)).toEqual(['Purchase typepick ✏️', 'Date rangepick ✏️'])
    expect(question(app)).toBe('How much have I spent on … …?')
    expect(text(card(app))).toContain('Pick the empty filter to see the answer.')
    await tap(sheet(), 'Costume')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Date range']))
    expect(chips(app)).toEqual(['Purchase typeCostume', 'Date rangepick ✏️'])
    await new Promise((resolve) => setTimeout(resolve))
    expect(focused().attributes('aria-label')).toBe('Choose Date range')
    await tap(sheet(), 'in 2026')
    await vi.waitFor(() => expect(answer(app)).toBe('Rp397,000 ($24.97)'))
    expect(sheets()).toEqual([])
    expect(question(app)).toBe('How much have I spent on Costume in 2026?')
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'Date range').element))
  })

  it('stay closed once closed, until a chip is tapped', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    await pickFact(app, 'Spending', 'Money spent')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Purchase type']))
    await escape()
    expect(sheets()).toEqual([])
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'Purchase type').element))
    expect(text(card(app))).toContain('Pick the empty filter')
    await openChip(app, 'Date range')
    expect(sheets()).toEqual(['Choose Date range'])
    await tap(sheet(), 'Close')
    expect(sheets()).toEqual([])
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'Date range').element))
  })

  it('do not open the next one after a change', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    await pickFact(app, 'Spending', 'Money spent')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Purchase type']))
    await tap(sheet(), 'Costume')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Date range']))
    await tap(sheet(), 'Close')
    await openChip(app, 'Purchase type')
    await tap(sheet(), 'Music Pack')
    await vi.waitFor(() => expect(chips(app)[0]).toBe('Purchase typeMusic Pack'))
    expect(sheets()).toEqual([])
  })

  it('change the answer, one at a time', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    expect(answer(app)).toBe('Rp525,000 ($32.95)')
    await openChip(app, 'Purchase type')
    // "Any" stands apart, and what is chosen is marked.
    expect(sheet().findAll('[role=group]')[0].findAll('button').map(text)).toEqual(['any type'])
    expect(button(sheet(), 'any type').attributes('aria-pressed')).toBe('true')
    await tap(sheet(), 'Monthly Pass')
    await vi.waitFor(() => expect(answer(app)).toBe('Rp79,000 ($4.99)'))
    expect(sheets()).toEqual([])
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'Purchase type').element))
  })

  it('can be drawn at random, one or all', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await openChip(app, 'Purchase type')
    draws(0.99)
    await tap(sheet(), 'Random')
    await vi.waitFor(() =>
      expect(chips(app)).toEqual(['Purchase typeMusic Pack', 'Date rangeany period']),
    )
    draws(0, 0.99)
    await press(app, 'Randomize every filter')
    await vi.waitFor(() =>
      expect(chips(app)).toEqual(['Purchase typeany type', 'Date rangein 2026']),
    )
    expect(title(app)).toBe('Money spent')
  })

  it('take dates by hand', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-total', 0, 0)
    await openChip(app, 'Date range')
    await field(sheet(), 'From').setValue('2026-12-01')
    await sheet().get('form').trigger('submit')
    await vi.waitFor(() => expect(answer(app)).toBe('Rp238,000 ($14.98)'))
    expect(chips(app)[1]).toBe('Date rangesince 1 Dec 2026')
    expect(question(app)).toBe('How much have I spent on anything since 1 Dec 2026?')
    await openChip(app, 'Date range')
    expect(field(sheet(), 'From').element.value).toBe('2026-12-01')
    await field(sheet(), 'From').setValue('2026-11-01')
    await field(sheet(), 'To').setValue('2026-11-30')
    await sheet().get('form').trigger('submit')
    await vi.waitFor(() => expect(chips(app)[1]).toBe('Date rangefrom 1 Nov 2026 to 30 Nov 2026'))
  })

  it('show portraits for a Nikke, only of those the fact knows', async () => {
    fillSheet(SPENDING, UNITS, PULLS)
    const app = await openOn('spending-worst-day')
    await pickFact(app, 'Pulls', 'Last arrival')
    await vi.waitFor(() => expect(sheets()).toEqual(['Pick Nikke']))
    expect(text(sheet().get('[role=status]'))).toBe('2 of 2')
    await tap(sheet(), 'Rapi')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose Source']))
    await tap(sheet(), 'Social')
    await vi.waitFor(() => expect(answer(app)).toBe('1 Dec 2026'))

    await openChip(app, 'NIKKE')
    expect(button(sheet(), 'Rapi').attributes('aria-pressed')).toBe('true')
    await tap(sheet(), 'Close')
    await vi.waitFor(() => expect(sheets()).toEqual([]))
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'NIKKE').element))
    await openChip(app, 'NIKKE')
    await tap(sheet(), 'Noah')
    await vi.waitFor(() => expect(answer(app)).toBe('6 Dec 2026'))
    expect(sheets()).toEqual([])
    await vi.waitFor(() => expect(focused().element).toBe(chip(app, 'NIKKE').element))
  })

  it('wait for the portraits rather than list the names first', async () => {
    const api = fillSheet(UNITS, PULLS)
    const app = await openOn('pulls-last-visit', 0, 0)
    const release = holding(api, NIKKE_DATABASE_TAB.tab)
    await openChip(app, 'NIKKE')
    expect(sheets()).toEqual([])
    release()
    await vi.waitFor(() => expect(sheets()).toEqual(['Pick Nikke']))
  })

  it('list the names instead when the portraits cannot be read', async () => {
    useSheetsApi(failing(fillSheet(PULLS), NIKKE_DATABASE_TAB.tab))
    const app = await openOn('pulls-last-visit', 0, 0)
    await openChip(app, 'NIKKE')
    await vi.waitFor(() => expect(sheets()).toEqual(['Choose NIKKE']))
    expect(options('NIKKE')).toEqual(['Rapi', 'Noah'])
  })
})

describe('the answer', () => {
  it('can be none', async () => {
    fillSheet(rows(SPENDING_TAB))
    const app = await openOn('spending-worst-day')
    expect(text(card(app))).toContain('No answer')
    expect(text(card(app))).toContain('Nothing in the sheet matches this combination.')
    expect(() => button(app, 'Show the rows')).toThrow()
  })

  it('can fail, and be tried again with its filters drawn', async () => {
    const api = fillSheet(SPENDING)
    useSheetsApi({ ...api, batchGetValues: away })
    const app = await openOn('spending-total')
    expect(text(card(app).get('[role=alert]'))).toContain('Google is away.')
    expect(chips(app)).toEqual([])
    useSheetsApi(api)
    draws(0, 0)
    await press(app, 'Retry')
    await vi.waitFor(() => expect(answer(app)).toBe('Rp525,000 ($32.95)'))
    expect(card(app).find('[role=alert]').exists()).toBe(false)
  })

  it('says how many it ties with, and shows what is behind it', async () => {
    fillSheet(SPENDING)
    const app = await openOn('spending-worst-day')
    expect(text(card(app))).toContain('tied with 1 more')
    expect(card(app).findAll('li')).toHaveLength(0)
    const fold = button(app, 'Show the rows ✏️')
    expect(fold.attributes('aria-expanded')).toBe('false')
    await fold.trigger('click')
    expect(text(fold)).toBe('Hide the rows')
    expect(fold.attributes('aria-expanded')).toBe('true')
    expect(card(app).findAll('h4').map(text)).toEqual(['Tied (2)', 'Rows (3)'])
    expect(card(app).findAll('li').map(text)).toEqual([
      '1 Nov 2026, Rp238,000 ($14.98)(the answer)',
      '10 Dec 2026, Rp238,000 ($14.98)',
      '1 Nov 2026, Rp238,000 ($14.98)',
      '10 Dec 2026, Rp238,000 ($14.98)',
      '1 Jun 2025, Rp49,000 ($2.99)',
    ])
    await fold.trigger('click')
    expect(card(app).findAll('li')).toHaveLength(0)
  })

  it('shows ten rows, then all, and folds again for another answer', async () => {
    fillSheet(
      rows(
        SPENDING_TAB,
        ...Array.from({ length: 12 }, (_, i) =>
          bought(`2026-11-${10 + i}`, `Album ${i + 1}`, 'Music Pack', 1000, 1),
        ),
      ),
    )
    const app = await openOn('spending-count', 0, 0)
    expect(text(card(app))).not.toContain('tied with')
    await press(app, 'Show the rows ✏️')
    expect(card(app).findAll('h4').map(text)).toEqual(['Rows (12)'])
    expect(card(app).findAll('li')).toHaveLength(10)
    await press(app, 'Show all 12')
    expect(card(app).findAll('li')).toHaveLength(12)
    expect(() => button(app, 'Show all 12')).toThrow()
    await openChip(app, 'Purchase type')
    await tap(sheet(), 'Music Pack')
    await vi.waitFor(() => button(app, 'Show the rows ✏️'))
    expect(card(app).findAll('li')).toHaveLength(0)
    await says(app, '12')
  })
})
