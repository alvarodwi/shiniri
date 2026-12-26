import { DOMWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SPENDING_TAB, SPREADSHEETS } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readCache, useSheetsApi } from '@/stores/authStore'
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
import { away, failing, fillSheet, logged, nikkes, rows } from '@/testing/sheet'

// Past midnight in WIB, but before the game's reset: a purchase goes on the calendar day.
const TODAY = '2026-12-21'
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T18:00:00Z') })
  reduceMotion()
})
afterEach(() => void vi.useRealTimers())

const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Gacha')!.audit
const UNITS = nikkes(
  { nikke: 'Rapi' },
  { nikke: 'Asuka', manufacturer: 'ABNORMAL', limited: true },
  { nikke: 'Noah', manufacturer: 'PILGRIM', overspec: true },
  { nikke: 'Neon', rarity: 'SR' },
)
const bought = (
  packageName: string,
  type: string,
  priceIdr: number,
  priceUsd: number,
  platform: string,
) => ({ date: '2026-11-01', packageName, type, priceIdr, priceUsd, platform })
const HISTORY = rows(
  SPENDING_TAB,
  bought('30-day supply', 'Monthly Pass', 79000, 4.99, 'RazerGold'),
  bought('Rapi Costume', 'Costume', 159000, 9.99, 'Apple'),
  bought('First Album', 'Music Pack', 49000, 2.99, 'DebitCard'),
  bought('Second Album', 'Music Pack', 59000, 3.99, 'GooglePlay'),
)
/** Where the next purchase lands, below the four above. */
const NEXT = "'Spending'!A6:G6"

async function openSpending(...tabs: Parameters<typeof fillSheet>) {
  const api = fillSheet(HISTORY, UNITS, ...tabs)
  const app = await openApp('/gacha/spending')
  await vi.waitFor(() => field(app, 'Type'))
  return { api, app }
}

const setType = (app: App, type: string) => field(app, 'Type').setValue(type)
const setPrices = async (app: App, idr: string, usd: string) => {
  await field(app, 'IDR price').setValue(idr)
  await field(app, 'USD price').setValue(usd)
}
const prices = (app: App) => [
  field(app, 'IDR price').element.value,
  field(app, 'USD price').element.value,
]
const platform = (app: App) => group(app, 'Platform').findAll('[aria-pressed=true]').map(text)
/** The labels of the last note, which asks for what the type needs. */
const asks = (app: App) => app.get('section[aria-label=Package]').findAll('label, h3').map(text)
const picked = (app: App) => app.findAll('[aria-label="Picked Nikkes"] button').map(text)

const dialog = () => new DOMWrapper(document.body).get('[role=dialog]')
async function pick(app: App, name: string) {
  await press(app, picked(app).length ? 'Change Nikke' : 'Pick Nikke')
  await press(dialog(), name)
}
const save = (app: App) => saveButton(app).trigger('click')
/** Waits until the purchase is saved and the sheet read again. */
async function landed(app: App) {
  await says(app, `Saved to ${NEXT}.`)
  await vi.waitFor(() => expect(saveButton(app).attributes('aria-busy')).toBeUndefined())
}
/** What was added below the history. */
const added = async (api: SheetsApi) => (await logged(api, SPENDING_TAB)).slice(4)
/** Checks that this purchase landed, with its audit row. */
async function expectLogged(api: SheetsApi, purchase: string[]) {
  expect(await added(api)).toEqual([purchase])
  expect(await logged(api, AUDIT_TAB)).toEqual([[`${TODAY} 01:00:00`, 'Spending', NEXT, '1']])
}

describe('each kind of purchase', () => {
  it('starts without a type, on the calendar day', async () => {
    fillSheet(HISTORY, UNITS)
    const app = await openApp('/gacha/spending')
    await vi.waitFor(() => expect(text(app.get('main [role=status]'))).toBe('Reading the sheet…'))
    await vi.waitFor(() => field(app, 'Type'))
    expect(field(app, 'Date').element.value).toBe(TODAY)
    expect(text(field(app, 'Type'))).toBe(
      'Pick a typeMonthly PassCostumeMission PassEvent PassCostume GachaMusic Pack',
    )
    expect(field(app, 'Type').element.value).toBe('')
    expect(asks(app)).toEqual(['Notes'])
    expect(text(app)).toContain('Pick a type to save.')
    expect(canSave(app)).toBe(false)
  })

  it('logs a Monthly Pass at its last price, then starts over', async () => {
    const { api, app } = await openSpending()
    await setType(app, 'Monthly Pass')
    expect(asks(app)).toEqual(['Notes'])
    expect(text(app)).toContain('Package: 30-day supply')
    expect(prices(app)).toEqual(['79000', '4.99'])
    expect(platform(app)).toEqual(['RazerGold'])
    await save(app)
    expect(text(saveButton(app))).toBe('Saving…')
    await landed(app)
    await expectLogged(api, [TODAY, '30-day supply', 'Monthly Pass', '79000', '4.99', 'RazerGold'])
    // Nothing is left to fill in, so a second tap can't log it twice.
    expect(field(app, 'Type').element.value).toBe('')
    expect(prices(app)).toEqual(['', ''])
    expect(canSave(app)).toBe(false)
  })

  it.each(['Costume', 'Costume Gacha'])('logs a %s for an SSR', async (type) => {
    const { api, app } = await openSpending()
    await setType(app, type)
    expect(asks(app)).toEqual(['SSR', 'Notes'])
    expect(text(app)).not.toContain('Package:')
    await setPrices(app, '320000', '19.9')
    await press(group(app, 'Platform'), 'GooglePlay')
    expect(text(app)).toContain('Pick an SSR to save.')
    expect(canSave(app)).toBe(false)
    await pick(app, 'Asuka')
    expect(picked(app)).toEqual(['Asuka'])
    await field(app, 'Notes').setValue(' on sale ')
    await save(app)
    await landed(app)
    await expectLogged(api, [
      TODAY,
      `Asuka ${type}`,
      type,
      '320000',
      '19.9',
      'GooglePlay',
      'on sale',
    ])
  })

  it.each(['Mission Pass', 'Event Pass'])('logs a %s for an SSR and a month', async (type) => {
    const { api, app } = await openSpending()
    await setType(app, type)
    expect(asks(app)).toEqual(['SSR', 'Month', 'Notes'])
    expect(text(field(app, 'Month').get('option'))).toBe('From date: December')
    await field(app, 'Date').setValue('')
    expect(text(field(app, 'Month').get('option'))).toBe('From date: none')
    await field(app, 'Date').setValue('2026-11-30')
    expect(text(field(app, 'Month').get('option'))).toBe('From date: November')
    await setPrices(app, '79000', '4.99')
    await press(group(app, 'Platform'), 'Apple')
    await pick(app, 'Noah')
    if (type === 'Event Pass') await field(app, 'Month').setValue('October')
    await save(app)
    await landed(app)
    const month = type === 'Event Pass' ? 'October' : 'November'
    await expectLogged(api, [
      '2026-11-30',
      `Noah ${type} (${month})`,
      type,
      '79000',
      '4.99',
      'Apple',
    ])
  })

  it('logs a Music Pack by name, and offers the names used before', async () => {
    const { api, app } = await openSpending()
    await setType(app, 'Music Pack')
    expect(asks(app)).toEqual(['Package name', 'Notes'])
    const list = field(app, 'Package name').element.list!
    expect([...list.options].map((o) => o.value)).toEqual(['Second Album', 'First Album'])
    expect(platform(app)).toEqual(['GooglePlay'])
    await field(app, 'Package name').setValue('  ')
    expect(text(app)).toContain('Name the package to save.')
    // The platform follows the package, until one is picked.
    await field(app, 'Package name').setValue('First Album')
    expect(platform(app)).toEqual(['DebitCard'])
    await press(group(app, 'Platform'), 'Apple')
    await field(app, 'Package name').setValue('Third Album')
    expect(platform(app)).toEqual(['Apple'])
    await save(app)
    await landed(app)
    await expectLogged(api, [TODAY, 'Third Album', 'Music Pack', '59000', '3.99', 'Apple'])
  })

  it('offers every SSR, limited and overspec too, one at a time', async () => {
    const { app } = await openSpending()
    await setType(app, 'Costume')
    await press(app, 'Pick Nikke')
    const names = dialog()
      .findAll('button[aria-pressed]')
      .map(text)
      .filter((name) => ['Rapi', 'Asuka', 'Noah', 'Neon'].includes(name))
    expect(names.sort()).toEqual(['Asuka', 'Noah', 'Rapi'])
    await press(dialog(), 'Rapi')
    expect(canSave(app)).toBe(true)
    await pick(app, 'Noah')
    expect(picked(app)).toEqual(['Noah'])
    await press(app, 'Remove Noah')
    expect(picked(app)).toEqual([])
    expect(canSave(app)).toBe(false)
  })
})

describe('changing the type', () => {
  it('fills in its last prices, and drops what the other type asked for', async () => {
    const { app } = await openSpending()
    await setType(app, 'Costume')
    await pick(app, 'Rapi')
    expect(prices(app)).toEqual(['159000', '9.99'])
    await setType(app, 'Music Pack')
    expect(prices(app)).toEqual(['59000', '3.99'])
    await field(app, 'Package name').setValue('First Album')
    await setType(app, 'Event Pass')
    expect(prices(app)).toEqual(['', ''])
    expect(picked(app)).toEqual([])
  })

  it('starts over with the name, the month and the platform', async () => {
    const { app } = await openSpending()
    await setType(app, 'Music Pack')
    await field(app, 'Package name').setValue('Third Album')
    await press(group(app, 'Platform'), 'Apple')
    await setType(app, 'Monthly Pass')
    expect(platform(app)).toEqual(['RazerGold'])
    await setType(app, 'Music Pack')
    expect(field(app, 'Package name').element.value).toBe('')
    await setType(app, 'Mission Pass')
    await field(app, 'Month').setValue('October')
    await setType(app, 'Event Pass')
    expect(field(app, 'Month').element.value).toBe('')
  })

  it('keeps prices that were typed', async () => {
    const { app } = await openSpending()
    await setPrices(app, '99000', '5.99')
    await setType(app, 'Costume')
    expect(prices(app)).toEqual(['99000', '5.99'])
  })
})

describe('the prices', () => {
  const idr = (app: App) => text(app.get('#spending-idr-hint'))
  const usd = (app: App) => text(app.get('#spending-usd-hint'))

  it('say why they cannot be saved', async () => {
    const { app } = await openSpending()
    await setType(app, 'Monthly Pass')
    expect([idr(app), usd(app)]).toEqual(['', ''])
    await setPrices(app, '', '')
    expect([idr(app), usd(app)]).toEqual(['', ''])
    expect(field(app, 'IDR price').attributes('aria-invalid')).toBe('false')
    await setPrices(app, '79.000', '4,99')
    expect([idr(app), usd(app)]).toEqual([
      'Whole rupiah, no dots or commas',
      'Like 4.99, dot for cents',
    ])
    expect(field(app, 'IDR price').attributes('aria-invalid')).toBe('true')
    expect(field(app, 'USD price').attributes('aria-invalid')).toBe('true')
    expect(text(app)).toContain('Fix the prices to save.')
    expect(canSave(app)).toBe(false)
    await setPrices(app, '79000', '')
    expect([idr(app), usd(app)]).toEqual(['', ''])
    expect(field(app, 'USD price').attributes('aria-invalid')).toBe('false')
    expect(text(app)).toContain('Fix the prices to save.')
  })

  it('ask about a rupiah price that looks too low, but let it be', async () => {
    const { app } = await openSpending()
    await setType(app, 'Monthly Pass')
    await field(app, 'IDR price').setValue('999')
    expect(idr(app)).toBe('Under 1000, a missing zero?')
    expect(field(app, 'IDR price').attributes('aria-invalid')).toBe('false')
    expect(canSave(app)).toBe(true)
    await field(app, 'IDR price').setValue('1000')
    expect(idr(app)).toBe('')
  })
})

describe('saving', () => {
  it('waits for a platform and a date', async () => {
    const { app } = await openSpending(rows(SPENDING_TAB))
    await setType(app, 'Monthly Pass')
    await setPrices(app, '79000', '4.99')
    expect(platform(app)).toEqual([])
    expect(text(app)).toContain('Fill in the rest of the form to save.')
    await press(group(app, 'Platform'), 'Apple')
    expect(canSave(app)).toBe(true)
    await field(app, 'Date').setValue('')
    expect(canSave(app)).toBe(false)
  })

  it('keeps the type, prices and platform for another one like it', async () => {
    const { app } = await openSpending()
    await setType(app, 'Costume')
    await setPrices(app, '320000', '19.99')
    await pick(app, 'Rapi')
    await press(group(app, 'Platform'), 'DebitCard')
    await field(app, 'Notes').setValue('gift')
    const type = field(app, 'Type').element
    await save(app)
    await landed(app)
    // The form stays while the sheet is read again, or the focus would be lost.
    expect(type.isConnected).toBe(true)
    expect(field(app, 'Type').element.value).toBe('Costume')
    expect(prices(app)).toEqual(['320000', '19.99'])
    expect(platform(app)).toEqual(['DebitCard'])
    expect(picked(app)).toEqual([])
    expect(field(app, 'Notes').element.value).toBe('')
    expect(text(app)).toContain('Pick an SSR to save.')
  })

  it.each([
    ['at once with reduced motion', true, 'auto'],
    ['after a beat', false, 'smooth'],
  ])('brings the receipt into view %s', async (_, calm, behavior) => {
    const { app } = await openSpending()
    reduceMotion(calm)
    const into = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    await setType(app, 'Monthly Pass')
    await save(app)
    await landed(app)
    if (!calm) expect(into).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(into).toHaveBeenCalledWith({ block: 'nearest', behavior }))
    expect(text(new DOMWrapper(into.mock.contexts[0] as Element))).toBe(`Saved to ${NEXT}.`)
  })

  it('keeps the form when a save fails, and tries again', async () => {
    const { api, app } = await openSpending()
    await setType(app, 'Music Pack')
    await field(app, 'Package name').setValue('Third Album')
    useSheetsApi({ ...api, batchUpdateValues: away })
    await save(app)
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe('Google is away.'))
    expect(text(app)).not.toContain('Saved to')
    expect(field(app, 'Package name').element.value).toBe('Third Album')
    expect(await added(api)).toEqual([])
    expect(await logged(api, AUDIT_TAB)).toEqual([])

    useSheetsApi(api)
    await press(app, 'Try again: Save spending')
    await landed(app)
    expect(await added(api)).toHaveLength(1)
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('cannot log a purchase twice when the read after it fails', async () => {
    const { api, app } = await openSpending()
    await setType(app, 'Monthly Pass')
    // Only what the form reads. The save itself reads one tab at a time.
    useSheetsApi({ ...api, batchGetValues: away })
    await readCache.clear()
    await save(app)
    await says(app, `Saved to ${NEXT}.`)
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe('Google is away.'))
    expect(field(app, 'Type').element.value).toBe('')
    expect(canSave(app)).toBe(false)
    expect(await added(api)).toHaveLength(1)
  })

  it('reads the sheet again on request, and saves a full purchase without it', async () => {
    const api = fillSheet(HISTORY, UNITS)
    useSheetsApi(failing(api, 'NikkeDatabase'))
    const app = await openApp('/gacha/spending')
    await vi.waitFor(() => button(app, 'Read the sheet again'))
    await setType(app, 'Music Pack')
    await field(app, 'Package name').setValue('Third Album')
    await setPrices(app, '49000', '2.99')
    await press(group(app, 'Platform'), 'Apple')
    expect(canSave(app)).toBe(true)
    expect(text(saveButton(app))).toBe('Save spending')

    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => field(app, 'Package name'))
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(field(app, 'Package name').element.value).toBe('Third Album')
  })

  it('says that the sheet cannot be read, and reads it on the next visit', async () => {
    const api = fillSheet(HISTORY, UNITS)
    useSheetsApi(failing(api, 'Spending'))
    const app = await openApp('/gacha/spending')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe('Google is away.'))
    expect(canSave(app)).toBe(false)

    useSheetsApi(api)
    await app.get('a[href="#/gacha/banners"]').trigger('click')
    await vi.waitFor(() => expect(() => button(app, 'Refresh')).not.toThrow())
    await app.get('a[href="#/gacha/spending"]').trigger('click')
    await vi.waitFor(() => field(app, 'Type'))
    expect(app.find('[role=alert]').exists()).toBe(false)
    await setType(app, 'Monthly Pass')
    expect(prices(app)).toEqual(['79000', '4.99'])
  })
})
