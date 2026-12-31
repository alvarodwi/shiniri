import { DOMWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ALL_PULLS_TAB,
  EVENT_TAB,
  EXCHANGE_TAB,
  EXTRA_TAB,
  MOLD_TAB,
  NIKKE_DATABASE_TAB,
  ORDINARY_TAB,
  OVERCORE_TAB,
  PROFILE_TAB,
  ROSTER_LOG_TAB,
  SOCIAL_TAB,
  SPREADSHEETS,
} from '@/config/sheets'
import { router } from '@/router'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { useSheetsApi } from '@/stores/authStore'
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
import { serve } from '@/testing/server'
import { fillSheet, logged, nikkes, rows } from '@/testing/sheet'

const TODAY = '2026-12-20'
const EARLIER = '2026-12-18'
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) }))
afterEach(() => void vi.useRealTimers())

const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Gacha')!.audit
const audit = (form: string, ranges: string, count: number) => [
  [`${TODAY} 19:00:00`, form, ranges, String(count)],
]

const UNITS = nikkes(
  { nameCode: 5001, nikke: 'Rapi' },
  { nameCode: 5002, nikke: 'Anis', manufacturer: 'TETRA' },
  { nameCode: 5003, nikke: 'Noah', manufacturer: 'PILGRIM', overspec: true },
  { nikke: 'Ludmilla', manufacturer: 'MISSILIS', limited: true, releaseDate: '2025-12-05' },
  { nikke: 'Mary', manufacturer: 'TETRA', limited: true, releaseDate: '2025-07-04' },
  { nikke: 'Asuka', manufacturer: 'ABNORMAL', limited: true, releaseDate: '2024-08-22' },
  { nikke: 'Sin', manufacturer: 'ELYSION' },
  { nikke: 'Neon', rarity: 'SR' },
)
const PROFILE = rows(
  PROFILE_TAB,
  {
    date: '2026-12-01',
    elysionTower: 100,
    missilisTower: 100,
    tetraTower: 100,
    pilgrimTower: 100,
  },
  {
    date: '2026-12-19',
    paidGems: 1000,
    freeGems: 5000,
    recruitVouchers: 12,
    advRecruitVouchers: 4,
    goldMileage: 395,
    silverMileage: 150,
    elysionTower: 103,
    missilisTower: 100,
    tetraTower: 100,
    pilgrimTower: 100,
  },
)
// Rapi and Noah are at C7, so their next copy is an Overcore.
const ROSTER = rows(
  ROSTER_LOG_TAB,
  { date: '2026-11-10', nameCode: 5001, nikke: 'Rapi', copies: 11 },
  { date: '2026-11-10', nameCode: 5003, nikke: 'Noah', copies: 11 },
  { date: '2026-11-10', nameCode: 5002, nikke: 'Anis', copies: 3 },
)

/** The sheet with the tabs the forms read and write. Tabs given here replace the usual ones. */
const seed = (...tabs: Parameters<typeof fillSheet>) =>
  fillSheet(
    ...[
      SOCIAL_TAB,
      EVENT_TAB,
      ORDINARY_TAB,
      MOLD_TAB,
      EXCHANGE_TAB,
      EXTRA_TAB,
      OVERCORE_TAB,
      ALL_PULLS_TAB,
    ].map((tab) => rows(tab)),
    UNITS,
    PROFILE,
    ROSTER,
    ...tabs,
  )

const tab = (app: App) => text(app.get('[role=tab][aria-selected=true]'))
const onForm = (app: App, name: string) =>
  vi.waitFor(() => {
    expect(text(app.get('[role=tabpanel] h2'))).toBe(name)
    expect(app.get('[role=tabpanel]').find('label').exists()).toBe(true)
  })
async function openForm(form: string, name: string) {
  const app = await openApp(`/gacha/pulls?form=${form}`)
  await onForm(app, name)
  return app
}

const note = (app: App, name: string) => app.get(`section[aria-label="${name}"]`)
const dialog = () => new DOMWrapper(document.body).get('[role=dialog]')
const offered = () =>
  dialog()
    .findAll('button[aria-pressed]')
    .map(text)
    .filter((name) => /^[A-Z][a-z]+$/.test(name))

/** Opens the Nikke sheet of a note. */
const browse = (app: App, where: string, again = false) =>
  press(note(app, where), again ? 'Change Nikke' : 'Pick Nikke')
/** Picks Nikkes through the sheet. */
async function pick(app: App, where: string, ...names: string[]) {
  await browse(app, where)
  for (const name of names) await press(dialog(), name)
  // A single pick closes the sheet by itself.
  if (document.querySelector('[role=dialog]')) await dialog().get('.btn-save').trigger('click')
}
const picked = (app: App, where: string) =>
  note(app, where).findAll('[aria-label="Picked Nikkes"] button').map(text)

const save = (app: App) => saveButton(app).trigger('click')
/** Waits for the receipt note, and for the save bar to say it once the sheet is read again. */
async function landed(app: App, receipt: string) {
  await says(app, receipt)
  await says(app, 'Saved ✓')
}
const effects = (app: App) => app.findAll('section[aria-live] li').map(text)
/** What a row's bar says to a screen reader. */
const bars = (app: App) =>
  app
    .findAll('[role=progressbar]')
    .map((b) => [
      b.attributes('aria-label'),
      b.attributes('aria-valuenow'),
      b.attributes('aria-valuemax'),
    ])

describe('Social', () => {
  it('logs a session with an Overcore, then starts over', async () => {
    const api = seed()
    const app = await openForm('social', 'Social')
    expect(field(app, 'Date').element.value).toBe(TODAY)
    expect(text(app)).toContain('1 pull = 10')

    await field(app, 'Pulls').setValue('30')
    expect(text(app)).toContain('30 pulls = 300')
    await pick(app, 'SSR pulled', 'Rapi', 'Anis')
    expect(picked(app, 'SSR pulled')).toEqual(['Rapi', 'Anis'])
    expect(text(app)).toContain('SSR: 2')
    await field(app, 'Notes').setValue('lucky')
    await save(app)

    await landed(app, "Saved to 'Social'!A2:E2.")
    expect(text(app)).toContain('Rapi C8')
    expect(await logged(api, SOCIAL_TAB)).toEqual([[TODAY, '30', '2', 'Rapi, Anis', 'lucky']])
    expect(await logged(api, OVERCORE_TAB)).toEqual([[TODAY, 'Social', 'Rapi', 'Elysion']])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Social', "'Social'!A2:E2, 'Overcore'!A2:E2", 2),
    )
    expect(field(app, 'Pulls').element.value).toBe('')
    expect(field(app, 'Notes').element.value).toBe('')
    expect(picked(app, 'SSR pulled')).toEqual([])
    await vi.waitFor(() => expect(text(app)).toContain('Saved ✓ · Fill in the rest'))
  })

  it('needs a date and a number of pulls, and offers no limited or overspec Nikke', async () => {
    seed()
    const app = await openForm('social', 'Social')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Fill in the rest of the form to save.')
    await field(app, 'Pulls').setValue('ten')
    expect(canSave(app)).toBe(false)
    await field(app, 'Pulls').setValue('10')
    expect(canSave(app)).toBe(true)
    await field(app, 'Date').setValue('')
    expect(canSave(app)).toBe(false)
    await field(app, 'Date').setValue(EARLIER)
    expect(canSave(app)).toBe(true)

    await browse(app, 'SSR pulled')
    expect(offered()).toEqual(['Rapi', 'Anis', 'Sin'])
  })
})

const BANNER = { kind: 'nikke', start: '2026-12-10', end: '2026-12-30' }
const LUDMILLA = { ...BANNER, resourceId: '13', name: 'Ludmilla' }

describe('Event', () => {
  it('logs a session on the live banner', async () => {
    const api = seed()
    serve('/banners.json', [LUDMILLA])
    const app = await openForm('event', 'Event')
    // The only live banner fills in the rate-up and its type.
    expect(picked(app, 'Rate-up and spend')).toEqual(['Ludmilla'])
    expect(field(app, 'Banner type').element.value).toBe('Winter Limited')
    expect(tab(app)).toBe('Event')

    await field(app, 'Pulls').setValue('12')
    await field(app, 'Tix').setValue('2')
    expect(text(app)).toContain('12 pulls = 3,000 + 2')
    await press(app, 'Add Ludmilla')
    await pick(app, 'SSR pulled', 'Rapi')
    expect(picked(app, 'SSR pulled')).toEqual(['Ludmilla', 'Rapi'])
    await field(app, 'Notes').setValue('last day')
    await save(app)

    await landed(app, "Saved to 'Event'!A2:I2.")
    expect(text(app)).toContain('Rapi C8')
    expect(await logged(api, EVENT_TAB)).toEqual([
      [TODAY, 'Ludmilla', 'Winter Limited', '3000', '2', '12', '2', 'Ludmilla, Rapi', 'last day'],
    ])
    expect(await logged(api, OVERCORE_TAB)).toEqual([[TODAY, 'Event', 'Rapi', 'Elysion']])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Event', "'Event'!A2:I2, 'Overcore'!A2:E2", 2),
    )
    // The balances already count the save.
    await vi.waitFor(() =>
      expect(effects(app)).toEqual([
        'Gems3,00010 pulls ready',
        'Advanced vouchers22 pulls ready',
        'Gold mileage4072 sparks ready',
      ]),
    )
    expect(field(app, 'Pulls').element.value).toBe('')
    expect(picked(app, 'Rate-up and spend')).toEqual(['Ludmilla'])
  })

  it('previews what the pulls take from the balances and give back', async () => {
    seed()
    const app = await openForm('event', 'Event')
    expect(effects(app)).toEqual([
      'Gems6,00020 pulls ready',
      'Advanced vouchers44 pulls ready',
      'Gold mileage3951 sparks ready',
    ])
    expect(text(app)).toContain('Balance')
    expect(bars(app)).toEqual([])

    await field(app, 'Pulls').setValue('10')
    await field(app, 'Tix').setValue('1')
    expect(text(app)).toContain('After this save')
    expect(effects(app)).toEqual([
      'Gems6,000to3,30011 pulls ready',
      'Advanced vouchers4to33 pulls ready',
      'Gold mileage395to4052 sparks ready',
    ])
    expect(bars(app)).toEqual([
      ['Gems left of 6000', '3300', '6000'],
      ['Advanced vouchers left of 4', '3', '4'],
      ['Gold mileage toward the next 200', '5', '200'],
    ])
    expect(text(app)).toContain('since Profile 2026-12-19, same-day logs not counted')
    expect(text(app)).not.toContain(': since Profile')

    await field(app, 'Pulls').setValue('40')
    await press(app, 'All tix')
    expect(text(app)).toContain('Not enough vouchers left since the last Profile snapshot.')
    expect(text(app)).not.toContain('Not enough gems')
    await press(app, 'All gems')
    expect(text(app)).toContain('Not enough gems left since the last Profile snapshot.')
    expect(text(app)).not.toContain('Not enough vouchers')
    // A warning, never a block.
    expect(canSave(app)).toBe(true)
  })

  it('names the balances when they count from different days', async () => {
    seed(
      rows(
        PROFILE_TAB,
        { date: '2026-12-10', goldMileage: 20 },
        { date: '2026-12-19', paidGems: 300, advRecruitVouchers: 1 },
      ),
    )
    const app = await openForm('event', 'Event')
    expect(text(app)).toContain('Gems, Advanced vouchers: since Profile 2026-12-19')
    expect(text(app)).toContain('Gold mileage: since Profile 2026-12-10')
  })

  it('saves without a preview when the balances cannot be read', async () => {
    const api = seed([{ ...PROFILE_TAB, headers: ['nothing'] }, []])
    const app = await openForm('event', 'Event')
    expect(effects(app)).toEqual([])
    await field(app, 'Pulls').setValue('1')
    await save(app)
    await landed(app, "Saved to 'Event'!A2:I2.")
    expect(await logged(api, EVENT_TAB)).toEqual([[TODAY, '', 'Regular', '300', '0', '1', '0']])
    expect(await logged(api, AUDIT_TAB)).toEqual(audit('Event', "'Event'!A2:I2", 1))
  })

  it('takes digits only, and no more tix than pulls', async () => {
    seed()
    const app = await openForm('event', 'Event')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('1 pull = 300')
    expect(field(app, 'Tix').element.disabled).toBe(true)
    expect(button(app, 'All tix').element.disabled).toBe(true)
    await field(app, 'Pulls').setValue('0')
    expect(text(app)).toContain('Under 1 pull')
    expect(canSave(app)).toBe(false)
    await field(app, 'Pulls').setValue('1o0 ')
    expect(field(app, 'Pulls').element.value).toBe('10')
    await field(app, 'Tix').setValue('99')
    expect(field(app, 'Tix').element.value).toBe('10')
    expect(text(app)).toContain('10 pulls = 0 + 10')
    expect(canSave(app)).toBe(true)
  })

  it('narrows the rate-up to the live banners, until every Nikke is asked for', async () => {
    seed()
    serve('/banners.json', [LUDMILLA, { ...BANNER, resourceId: '12', name: 'Noah' }])
    const app = await openForm('event', 'Event')
    // Two banners at once: neither is filled in.
    expect(picked(app, 'Rate-up and spend')).toEqual([])
    const pool = () => group(app, 'Rate-up pool').get('[aria-pressed=true]')
    expect(text(pool())).toBe('Live banner')
    await browse(app, 'Rate-up and spend')
    expect(offered()).toEqual(['Noah', 'Ludmilla'])
    await press(dialog(), 'Close')

    await press(app, 'All Nikke')
    expect(text(pool())).toBe('All Nikke')
    await pick(app, 'Rate-up and spend', 'Asuka')
    expect(field(app, 'Banner type').element.value).toBe('Collaboration Limited')
    await press(app, 'Live banner')
    await browse(app, 'Rate-up and spend', true)
    // The one already picked stays on offer.
    expect(offered()).toEqual(['Noah', 'Ludmilla', 'Asuka'])
  })

  it('drops a pick that the banner cannot give', async () => {
    seed()
    const app = await openForm('event', 'Event')
    expect(app.find('[aria-label="Rate-up pool"]').exists()).toBe(false)
    await pick(app, 'Rate-up and spend', 'Mary')
    expect(field(app, 'Banner type').element.value).toBe('Summer Limited')
    await press(app, 'Add Mary')
    await pick(app, 'SSR pulled', 'Rapi')
    expect(picked(app, 'SSR pulled')).toEqual(['Mary', 'Rapi'])

    await press(note(app, 'Rate-up and spend'), 'Remove Mary')
    expect(picked(app, 'SSR pulled')).toEqual(['Rapi'])
    expect(field(app, 'Banner type').element.value).toBe('Regular')

    await browse(app, 'SSR pulled')
    expect(offered()).toEqual(['Anis', 'Noah', 'Sin'])
    await press(dialog(), 'Done (1)')

    // By hand, for a banner the rules don't know.
    await field(app, 'Banner type').setValue('Winter Limited')
    await browse(app, 'SSR pulled')
    expect(offered()).toContain('Ludmilla')
  })

  it('follows the date to another banner', async () => {
    seed()
    serve('/banners.json', [LUDMILLA])
    const app = await openForm('event', 'Event')
    expect(picked(app, 'Rate-up and spend')).toEqual(['Ludmilla'])
    await field(app, 'Date').setValue('2026-12-01')
    expect(picked(app, 'Rate-up and spend')).toEqual([])
    expect(field(app, 'Banner type').element.value).toBe('Regular')
  })
})

describe('Ordinary', () => {
  it('previews and logs a session', async () => {
    const api = seed()
    const app = await openForm('ordinary', 'Ordinary')
    expect(canSave(app)).toBe(false)
    await field(app, 'Pulls').setValue('60')
    await field(app, 'Tix').setValue('10')
    expect(effects(app)).toEqual([
      'Gems6,000to-9,000⚠️Not enough gems left since the last Profile snapshot.',
      'Recruit vouchers12to22 pulls ready',
      'Silver mileage150to2101 sparks ready',
    ])
    await press(app, 'All tix')
    expect(text(app)).toContain('Not enough vouchers left since the last Profile snapshot.')

    await field(app, 'Pulls').setValue('11')
    await field(app, 'Tix').setValue('10')
    await browse(app, 'SSR pulled')
    expect(offered()).toEqual(['Rapi', 'Anis', 'Noah', 'Sin'])
    await press(dialog(), 'Done (0)')
    await pick(app, 'SSR pulled', 'Rapi')
    await field(app, 'Date').setValue(EARLIER)
    await field(app, 'Notes').setValue('daily')
    await save(app)

    await landed(app, "Saved to 'Ordinary'!A2:G2.")
    expect(text(app)).toContain('Rapi C8')
    expect(await logged(api, ORDINARY_TAB)).toEqual([
      [EARLIER, '300', '10', '11', '1', 'Rapi', 'daily'],
    ])
    expect(await logged(api, OVERCORE_TAB)).toEqual([[EARLIER, 'Ordinary', 'Rapi', 'Elysion']])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Ordinary', "'Ordinary'!A2:G2, 'Overcore'!A2:E2", 2),
    )
  })
})

it('names the Ordinary balances when they count from different days', async () => {
  seed(
    rows(
      PROFILE_TAB,
      { date: '2026-12-10', silverMileage: 20 },
      { date: '2026-12-11', recruitVouchers: 1 },
      { date: '2026-12-12', paidGems: 300 },
    ),
  )
  const app = await openForm('ordinary', 'Ordinary')
  expect(text(app)).toContain('Silver mileage: since Profile 2026-12-10')
  expect(text(app)).toContain('Recruit vouchers: since Profile 2026-12-11')
  expect(text(app)).toContain('Gems: since Profile 2026-12-12')
})

describe('Mold', () => {
  it('logs a Perfect mold and its overspec Overcore', async () => {
    const api = seed()
    const app = await openForm('mold', 'Mold')
    await field(app, 'Mold').setValue('Pilgrim')
    await press(app, 'Perfect')
    await field(app, 'Opens').setValue('1')
    expect(text(app)).toContain('SSR: 0 / 1')
    expect(text(app)).toContain('Perfect molds always give an SSR: pick one per mold.')
    expect(canSave(app)).toBe(false)
    // A warning about the balance, never a block.
    expect(effects(app)).toEqual([
      'Pilgrim Perfect shards20to-30⚠️Not enough shards for this, as far as the sheet knows. Save still works.',
    ])

    await browse(app, 'SSR pulled')
    expect(offered()).toEqual(['Noah'])
    await press(dialog(), 'Noah')
    await press(dialog(), 'Done (1)')
    expect(text(app)).not.toContain('pick one per mold')
    await field(app, 'Date').setValue(EARLIER)
    await field(app, 'Notes').setValue('at last')
    await save(app)

    await landed(app, "Saved to 'Mold'!A2:F2.")
    expect(text(app)).toContain('Noah C8')
    expect(text(app)).toContain("And she's overspec.")
    expect(await logged(api, MOLD_TAB)).toEqual([
      [EARLIER, 'Pilgrim Perfect Mold', '1', '1', 'Noah', 'at last'],
    ])
    expect(await logged(api, OVERCORE_TAB)).toEqual([[EARLIER, 'Mold', 'Noah', 'Pilgrim']])
    expect(await logged(api, AUDIT_TAB)).toEqual(audit('Mold', "'Mold'!A2:F2, 'Overcore'!A2:E2", 2))
    expect(field(app, 'Mold').element.value).toBe('Purple')
  })

  it('counts the shards a mold costs and its busts give', async () => {
    seed()
    const app = await openForm('mold', 'Mold')
    await field(app, 'Opens').setValue('5')
    expect(effects(app)).toEqual([])

    await field(app, 'Mold').setValue('HQ')
    await pick(app, 'SSR pulled', 'Rapi')
    expect(effects(app)).toEqual(['HQ Perfect shards2to501 HQ Perfect ready'])
    await press(app, 'Perfect')
    await field(app, 'Opens').setValue('1')
    expect(effects(app)).toEqual([
      'HQ Perfect shards2to-48⚠️Not enough HQ Perfect shards for this, as far as the sheet knows. Save still works.',
    ])

    await field(app, 'Mold').setValue('Elysion')
    await press(app, 'Normal')
    expect(effects(app)).toEqual(['Elysion shards107to571 ready to open'])
  })

  it('keeps the variant where the family has it, and drops picks the mold cannot give', async () => {
    seed()
    const app = await openForm('mold', 'Mold')
    const variant = () => text(group(app, 'Variant').get('[aria-pressed=true]'))
    expect(field(app, 'Mold').element.value).toBe('Purple')
    expect(variant()).toBe('Normal')
    expect(button(app, 'Perfect').element.disabled).toBe(true)

    await field(app, 'Mold').setValue('Tetra')
    await press(app, 'Perfect')
    await pick(app, 'SSR pulled', 'Anis')
    await field(app, 'Mold').setValue('Elysion')
    expect(variant()).toBe('Perfect')
    expect(picked(app, 'SSR pulled')).toEqual([])
    await field(app, 'Mold').setValue('Purple')
    expect(variant()).toBe('Normal')
  })

  it('needs a number of opens, and no more SSRs than that', async () => {
    seed()
    const app = await openForm('mold', 'Mold')
    await pick(app, 'SSR pulled', 'Rapi', 'Anis')
    expect(text(app)).toContain('SSR: 2 / ?')
    expect(canSave(app)).toBe(false)
    await field(app, 'Opens').setValue('1')
    expect(text(app)).toContain('More SSRs than molds opened.')
    expect(canSave(app)).toBe(false)
    await field(app, 'Opens').setValue('3')
    expect(text(app)).not.toContain('More SSRs')
    expect(canSave(app)).toBe(true)
  })
})

describe('Exchange', () => {
  it('previews and logs one row per copy, past C7 too', async () => {
    const api = seed()
    const app = await openForm('exchange', 'Exchange')
    expect(field(app, 'Source').element.value).toBe('Gold Mileage')
    expect(canSave(app)).toBe(false)
    expect(effects(app)).toEqual(['Gold Mileage395to195'])

    await pick(app, 'Target', 'Rapi')
    expect(text(note(app, 'Target'))).toContain('RapiC7toC8')
    expect(text(app)).toContain('1 of 1 copy goes past C7 and is logged as Overcore.')
    await field(app, 'Copies').setValue('2')
    expect(text(note(app, 'Target'))).toContain('RapiC7toC9')
    expect(text(app)).toContain('2 of 2 copies go past C7 and are logged as Overcore.')
    expect(effects(app)).toEqual([
      'Gold Mileage395to-5⚠️Not enough mileage for this, as far as the sheet knows. Save still works.',
    ])
    await field(app, 'Date').setValue(EARLIER)
    await field(app, 'Notes').setValue('why')
    await save(app)

    await landed(app, "Saved to 'Exchange'!A2:D3.")
    expect(text(app)).toContain('Rapi C8 and Rapi C9')
    expect(await logged(api, EXCHANGE_TAB)).toEqual([
      [EARLIER, 'Rapi', 'Gold Mileage'],
      [EARLIER, 'Rapi', 'Gold Mileage', 'why'],
    ])
    expect(await logged(api, OVERCORE_TAB)).toEqual([
      [EARLIER, 'Exchange', 'Rapi', 'Elysion'],
      [EARLIER, 'Exchange', 'Rapi', 'Elysion'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Exchange', "'Exchange'!A2:D3, 'Overcore'!A2:E3", 4),
    )
    expect(field(app, 'Copies').element.value).toBe('1')
    expect(picked(app, 'Target')).toEqual([])
  })

  it('offers what the source sells, and drops a target it does not', async () => {
    seed()
    const app = await openForm('exchange', 'Exchange')
    await pick(app, 'Target', 'Ludmilla')
    expect(text(note(app, 'Target'))).toContain('LudmillaNot ownedtoBase')
    await field(app, 'Source').setValue('Silver Mileage')
    expect(picked(app, 'Target')).toEqual([])
    expect(effects(app)).toEqual([
      'Silver Mileage150to-50⚠️Not enough mileage for this, as far as the sheet knows. Save still works.',
    ])

    await field(app, 'Source').setValue('Union Chip')
    expect(effects(app)).toEqual([])
    await browse(app, 'Target')
    expect(offered()).toEqual(['Sin'])
    await press(dialog(), 'Sin')
    expect(document.querySelector('[role=dialog]')).toBeNull()
    expect(canSave(app)).toBe(true)
  })

  it('offers the Bonus Recruit list, with no mileage to spend', async () => {
    seed(nikkes({ nikke: 'Rapi' }, { nikke: 'Liter' }, { nikke: 'Helm' }))
    const app = await openForm('exchange', 'Exchange')
    await field(app, 'Source').setValue('Bonus Recruit')
    expect(effects(app)).toEqual([])
    expect(note(app, 'Exchange').get('img').attributes('src')).toContain('/recruit_voucher.webp')
    await browse(app, 'Target')
    expect(offered()).toEqual(['Liter', 'Helm'])
  })

  it('says how many sparks the mileage still holds', async () => {
    seed(rows(PROFILE_TAB, { date: '2026-12-19', goldMileage: 1000 }))
    const app = await openForm('exchange', 'Exchange')
    await field(app, 'Copies').setValue('2')
    expect(effects(app)).toEqual(['Gold Mileage1,000to6003 sparks left'])
    expect(text(app)).toContain('since Profile 2026-12-19')
  })

  it('needs 1 to 11 copies', async () => {
    seed()
    const app = await openForm('exchange', 'Exchange')
    expect(text(app)).toContain('1 to 11 copies, one row each.')
    await pick(app, 'Target', 'Anis')
    expect(text(note(app, 'Target'))).toContain('Anis2★to3★')
    expect(text(app)).not.toContain('past C7')
    for (const [copies, ok] of [
      ['0', false],
      ['12', false],
      ['', false],
      ['11', true],
    ] as const) {
      await field(app, 'Copies').setValue(copies)
      expect(canSave(app), copies).toBe(ok)
    }
  })
})

describe('Extra', () => {
  it('logs a welfare Nikke, one row per copy', async () => {
    const api = seed()
    const app = await openForm('extra', 'Extra')
    expect(field(app, 'Type').element.value).toBe('Welfare Unit')
    expect(text(app)).toContain('1 to 11 copies, one row each.')
    await field(app, 'Copies').setValue('2')
    await browse(app, 'Pulled')
    expect(offered()).toEqual(['Rapi', 'Anis', 'Noah', 'Sin'])
    await press(dialog(), 'Rapi')
    expect(canSave(app)).toBe(false)
    await field(app, 'Info').setValue('4th Anniv')
    expect(canSave(app)).toBe(true)
    await field(app, 'Notes').setValue('gift')
    await save(app)

    await landed(app, "Saved to 'Extra'!A2:I3.")
    expect(text(app)).toContain('Rapi C8 and Rapi C9')
    const row = [TODAY, 'Welfare Unit', '4th Anniv', '', '', '1', '1', 'Rapi']
    expect(await logged(api, EXTRA_TAB)).toEqual([row, [...row, 'gift']])
    expect(await logged(api, OVERCORE_TAB)).toEqual([
      [TODAY, 'Extra', 'Rapi', 'Elysion'],
      [TODAY, 'Extra', 'Rapi', 'Elysion'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Extra', "'Extra'!A2:I3, 'Overcore'!A2:E3", 4),
    )
  })

  it('logs a free pull on the live banner', async () => {
    const api = seed()
    serve('/banners.json', [LUDMILLA])
    const app = await openForm('extra', 'Extra')
    await field(app, 'Info').setValue('left over')
    await field(app, 'Type').setValue('Free Pulls')
    expect(picked(app, 'Details')).toEqual(['Ludmilla'])
    expect(text(app)).toContain('1 pull, free.')
    // A hit is required: misses are not logged.
    expect(canSave(app)).toBe(false)
    await press(note(app, 'Pulled'), 'Add Ludmilla')
    expect(picked(app, 'Pulled')).toEqual(['Ludmilla'])
    await save(app)

    await landed(app, "Saved to 'Extra'!A2:I2.")
    expect(await logged(api, EXTRA_TAB)).toEqual([
      [TODAY, 'Free Pulls', '', 'Ludmilla', '', '1', '1', 'Ludmilla'],
    ])
    expect(await logged(api, OVERCORE_TAB)).toEqual([])
    expect(await logged(api, AUDIT_TAB)).toEqual(audit('Extra', "'Extra'!A2:I2", 1))
  })

  it('follows the date and the rate-up on a free pull', async () => {
    seed()
    serve('/banners.json', [LUDMILLA])
    const app = await openForm('extra', 'Extra')
    await field(app, 'Type').setValue('Free Pulls')
    await press(note(app, 'Pulled'), 'Add Ludmilla')
    await field(app, 'Date').setValue('2026-12-01')
    expect(picked(app, 'Details')).toEqual([])
    expect(picked(app, 'Pulled')).toEqual([])

    await browse(app, 'Details')
    // Free pulls never ride a collaboration.
    expect(offered()).toEqual(['Rapi', 'Anis', 'Noah', 'Ludmilla', 'Mary', 'Sin'])
    await press(dialog(), 'Mary')
    await browse(app, 'Pulled')
    expect(offered()).toEqual(['Rapi', 'Anis', 'Noah', 'Mary', 'Sin'])
    await press(dialog(), 'Rapi')
    expect(canSave(app)).toBe(true)

    await field(app, 'Date').setValue(TODAY)
    await press(app, 'All Nikke')
    await browse(app, 'Details', true)
    expect(offered()).toContain('Anis')
  })

  it('suggests the New Year recruits for a guaranteed SSR, by date', async () => {
    seed()
    const app = await openForm('extra', 'Extra')
    const suggested = () =>
      [...(field(app, 'Info').element.list?.options ?? [])].map((o) => o.value)
    expect(suggested()).toEqual([])
    await field(app, 'Type').setValue('Guaranteed SSR')
    expect(suggested()).toEqual(['Step Up 2027', 'New Year SSR Selection Box 2027'])
    await field(app, 'Date').setValue('2026-01-02')
    expect(suggested()).toEqual(['Step Up 2026', 'New Year SSR Selection Box 2026'])
    await field(app, 'Type').setValue('Welfare Pass')
    expect(suggested()).toEqual([])
  })

  it('logs a Step Up that gave no SSR', async () => {
    const api = seed()
    const app = await openForm('extra', 'Extra')
    await field(app, 'Type').setValue('Guaranteed SSR')
    await field(app, 'Info').setValue('Step Up 2027')
    // Picking a suggestion fills Info only.
    expect(field(app, 'Gems').element.value).toBe('')
    expect(field(app, 'Pulls').element.value).toBe('')
    await field(app, 'Gems').setValue('6600')
    expect(canSave(app)).toBe(false)
    await field(app, 'Pulls').setValue('31')
    await save(app)

    await landed(app, "Saved to 'Extra'!A2:I2.")
    expect(await logged(api, EXTRA_TAB)).toEqual([
      [TODAY, 'Guaranteed SSR', 'Step Up 2027', '', '6600', '31', '0'],
    ])
  })

  it('logs a guaranteed SSR, with its gems and pulls as typed', async () => {
    const api = seed()
    const app = await openForm('extra', 'Extra')
    await field(app, 'Type').setValue('Guaranteed SSR')
    await field(app, 'Info').setValue('Step Up 2026')
    await pick(app, 'Pulled', 'Anis', 'Sin')
    expect(text(app)).toContain('SSR: 2')
    expect(canSave(app)).toBe(false)
    await field(app, 'Pulls').setValue('10')
    expect(canSave(app)).toBe(true)
    await field(app, 'Gems').setValue('some')
    expect(canSave(app)).toBe(false)
    await field(app, 'Gems').setValue('2500')
    await save(app)

    await landed(app, "Saved to 'Extra'!A2:I2.")
    expect(await logged(api, EXTRA_TAB)).toEqual([
      [TODAY, 'Guaranteed SSR', 'Step Up 2026', '', '2500', '10', '2', 'Anis, Sin'],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual(audit('Extra', "'Extra'!A2:I2", 1))
  })
})

describe('switching forms', () => {
  it('keeps a draft, and marks its tab until the draft is gone', async () => {
    seed()
    serve('/banners.json', [LUDMILLA])
    const app = await openApp('/gacha/pulls')
    await onForm(app, 'Event')
    await vi.waitFor(() => expect(picked(app, 'Rate-up and spend')).toEqual(['Ludmilla']))
    // What the date filled in is not a draft.
    expect(app.findAll('[role=tab]').map(text)).toEqual([
      'Social',
      'Event',
      'Ordinary',
      'Mold',
      'Exchange',
      'Extra',
    ])
    await field(app, 'Pulls').setValue('7')

    await press(app, 'Social')
    await onForm(app, 'Social')
    expect(tab(app)).toBe('Social')
    await field(app, 'Notes').setValue('x')
    expect(app.findAll('[role=tab]').map(text).slice(0, 3)).toEqual([
      'Social • (unsaved)',
      'Event • (unsaved)',
      'Ordinary',
    ])
    await field(app, 'Notes').setValue('')
    expect(tab(app)).toBe('Social')

    await press(app, 'Event (unsaved)')
    expect(field(app, 'Pulls').element.value).toBe('7')
    await field(app, 'Pulls').setValue('')
    expect(tab(app)).toBe('Event')
  })

  it.each([
    ['Social', 'Pulls'],
    ['Event', 'Notes'],
    ['Ordinary', 'Pulls'],
    ['Mold', 'Opens'],
    ['Exchange', 'Notes'],
    ['Extra', 'Info'],
  ])('marks only %s for its own draft', async (form, label) => {
    seed()
    const app = await openForm(form.toLowerCase(), form)
    await field(app, label).setValue('1')
    const marked = app.findAll('[role=tab]').map(text)
    expect(marked.filter((t) => t.includes('unsaved'))).toEqual([`${form} • (unsaved)`])
  })

  it('opens the last form on the next visit', async () => {
    seed()
    const app = await openApp('/gacha/pulls')
    await onForm(app, 'Event')
    await press(app, 'Mold')
    app.unmount()
    await onForm(await openApp('/gacha/pulls'), 'Mold')
  })

  it('opens the form of an old bookmark once', async () => {
    seed()
    const app = await openApp('/exchange')
    await onForm(app, 'Exchange')
    await vi.waitFor(() => expect(address()).toBe('/gacha/pulls'))
    app.unmount()
    // Remembered like a form picked by hand.
    const next = await openApp('/gacha/pulls')
    await onForm(next, 'Exchange')
    next.unmount()
    await onForm(await openApp('/gacha/pulls?form=nope'), 'Exchange')
  })
})

it('opens the form of an old bookmark while Pulls is on screen', async () => {
  seed()
  const app = await openForm('social', 'Social')
  await router.push('/exchange')
  await onForm(app, 'Exchange')
  await vi.waitFor(() => expect(address()).toBe('/gacha/pulls'))
})

describe('when the sheet fails', () => {
  async function draft() {
    const app = await openForm('social', 'Social')
    await field(app, 'Pulls').setValue('20')
    await pick(app, 'SSR pulled', 'Rapi')
    await field(app, 'Notes').setValue('keep me')
    return app
  }
  function keeps(app: App) {
    expect(field(app, 'Pulls').element.value).toBe('20')
    expect(picked(app, 'SSR pulled')).toEqual(['Rapi'])
    expect(field(app, 'Notes').element.value).toBe('keep me')
  }
  const fails = (app: App, words: string) =>
    vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe(words))

  it('says why a save failed, keeps the entry and saves it once on the next try', async () => {
    const api = seed()
    const app = await draft()
    const down: SheetsApi = {
      ...api,
      batchUpdateValues: () => Promise.reject(new Error('Google said no.')),
    }
    useSheetsApi(down)
    await save(app)
    expect(text(saveButton(app))).toBe('Saving…')
    await fails(app, 'Google said no.')
    keeps(app)
    expect(text(app)).not.toContain('Saved')
    expect(text(app)).not.toContain('Rapi C8')
    for (const t of [SOCIAL_TAB, OVERCORE_TAB, AUDIT_TAB]) expect(await logged(api, t)).toEqual([])

    useSheetsApi(api)
    await press(app, 'Try again: Save session')
    await landed(app, "Saved to 'Social'!A2:E2.")
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(await logged(api, SOCIAL_TAB)).toEqual([[TODAY, '20', '1', 'Rapi', 'keep me']])
    expect(await logged(api, OVERCORE_TAB)).toEqual([[TODAY, 'Social', 'Rapi', 'Elysion']])
    expect(await logged(api, AUDIT_TAB)).toEqual(
      audit('Social', "'Social'!A2:E2, 'Overcore'!A2:E2", 2),
    )
  })

  it('cannot save the same entry twice when the sheet fails right after a save', async () => {
    const api = seed()
    const app = await draft()
    let down = false
    useSheetsApi({
      ...api,
      batchUpdateValues: async (...args) => {
        const done = await api.batchUpdateValues(...args)
        down = true
        return done
      },
      batchGetValues: (...args) =>
        down ? Promise.reject(new Error('Google is away.')) : api.batchGetValues!(...args),
    })
    await save(app)
    await fails(app, 'Google is away.')
    expect(text(app)).toContain("Saved to 'Social'!A2:E2.")
    expect(field(app, 'Pulls').element.value).toBe('')
    expect(canSave(app)).toBe(false)
    expect(text(saveButton(app))).toBe('Save session')
    expect(await logged(api, SOCIAL_TAB)).toHaveLength(1)

    useSheetsApi(api)
    await press(app, 'Read the sheet again')
    await onForm(app, 'Social')
    expect(app.find('[role=alert]').exists()).toBe(false)
    await field(app, 'Pulls').setValue('10')
    await vi.waitFor(() => expect(canSave(app)).toBe(true))
  })

  it('writes nothing when the Overcore check cannot read a copy', async () => {
    const api = seed(rows(ALL_PULLS_TAB, { date: '2026-12-01', nikke: 'Rapi', copy: '#REF!' }))
    const app = await draft()
    await save(app)
    await fails(app, 'AllPulls copy shows #REF! for Rapi')
    keeps(app)
    for (const t of [SOCIAL_TAB, OVERCORE_TAB, AUDIT_TAB]) expect(await logged(api, t)).toEqual([])
  })

  it('says why the Nikkes could not be read', async () => {
    seed([{ ...NIKKE_DATABASE_TAB, headers: ['nothing'] }, []])
    const app = await openForm('social', 'Social')
    await fails(app, 'Tab NikkeDatabase has no header "nameCode".')
    await field(app, 'Pulls').setValue('10')
    expect(canSave(app)).toBe(false)
    expect(text(saveButton(app))).toBe('Save session')

    // Reading again keeps what was typed.
    seed()
    await press(app, 'Read the sheet again')
    await vi.waitFor(() => expect(canSave(app)).toBe(true))
    expect(field(app, 'Pulls').element.value).toBe('10')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })
})

describe('the previews', () => {
  const gems = (app: App) => effects(app).find((e) => e.includes('Gems'))
  async function spend(app: App) {
    await press(app, 'Event')
    await onForm(app, 'Event')
    await pick(app, 'Rate-up and spend', 'Anis')
    await field(app, 'Pulls').setValue('10')
    await save(app)
    await says(app, 'Saved to')
  }

  it('count what another form saved since', async () => {
    seed()
    const app = await openForm('ordinary', 'Ordinary')
    await field(app, 'Pulls').setValue('1')
    expect(gems(app)).toContain('Gems6,000to5,700')
    await spend(app)
    await press(app, 'Ordinary (unsaved)')
    await vi.waitFor(() => expect(gems(app)).toContain('Gems3,000to2,700'))
    // The draft is still there.
    expect(field(app, 'Pulls').element.value).toBe('1')
  })

  it('are not read again while no form saved', async () => {
    const api = seed()
    const app = await openForm('ordinary', 'Ordinary')
    await press(app, 'Social')
    await onForm(app, 'Social')
    const batchGetValues = vi.fn(api.batchGetValues)
    useSheetsApi({ ...api, batchGetValues })
    await press(app, 'Ordinary')
    await onForm(app, 'Ordinary')
    expect(batchGetValues).not.toHaveBeenCalled()
  })

  it('catch up without losing the message of a failed save', async () => {
    const api = seed()
    const app = await openForm('ordinary', 'Ordinary')
    await field(app, 'Pulls').setValue('1')
    useSheetsApi({ ...api, batchUpdateValues: () => Promise.reject(new Error('Google said no.')) })
    await save(app)
    await says(app, 'Google said no.')
    useSheetsApi(api)
    await spend(app)
    await press(app, 'Ordinary (unsaved)')
    await vi.waitFor(() => expect(gems(app)).toContain('Gems3,000to2,700'))
    await says(app, 'Google said no.')
    expect(text(saveButton(app))).toBe('Try again: Save session')
  })
})

it('waits for the first read before it shows a form', async () => {
  seed()
  const app = await openApp('/gacha/pulls')
  for (const form of ['Event', 'Social', 'Ordinary', 'Mold', 'Exchange', 'Extra']) {
    if (form !== 'Event') await press(app, form)
    expect(text(app)).toContain('Reading the sheet…')
    await onForm(app, form)
    expect(text(app)).not.toContain('Reading the sheet…')
  }
})
