import { expect, it, vi } from 'vitest'

import { EQUIP_COMPARE_TAB } from '@/config/sheets'
import { readCache, useSheetsApi } from '@/stores/authStore'
import { openApp, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { fillSheet, rows } from '@/testing/sheet'

/** One line of EquipCompare: a piece, and how many were hauled and are worn. */
const piece = (name: string, haul: number, equipped: number) => {
  const [manufacturer, classType, slot] = name.split(' ')
  const unused = Math.max(haul - equipped, 0)
  return { manufacturer, class: classType, slot, haul, equipped, unused }
}
const seed = (...pieces: ReturnType<typeof piece>[]) =>
  fillSheet(rows(EQUIP_COMPARE_TAB, ...pieces))

async function open() {
  const app = await openApp('/journal/equip')
  await vi.waitFor(() => expect(text(app)).not.toContain('Reading the sheet…'))
  return app
}

/** The notes of the grid: what each manufacturer's summary says, and its cells by class. */
const makers = (app: App) =>
  app.findAll('details:has(table)').map((d) => ({
    says: text(d.get('summary')),
    grid: d.findAll('tbody tr').map((tr) => [tr.get('th'), ...tr.findAll('td')].map(text)),
  }))
const unused = (app: App) => app.get('details:not(:has(table))')
const tiles = (app: App) => unused(app).findAll('li .sr-only').map(text)

it('sets worn against hauled pieces, by manufacturer', async () => {
  seed(
    piece('Tetra Supporter Boots', 3, 1),
    piece('Tetra Attacker Helmet', 2, 2),
    // Worn, but never logged.
    piece('Elysion Defender Torso', 1, 3),
    piece('Elysion Defender Gloves', 0, 1),
    piece('Elysion Attacker Helmet', 4, 0),
    piece('Pilgrim Attacker Helmet', 0, 0),
  )
  const app = await open()
  expect(app.findAll('details thead')[0].findAll('th').map(text)).toEqual([
    'Class',
    'Helmet',
    'Torso',
    'Gloves',
    'Boots',
  ])
  expect(makers(app)).toEqual([
    {
      says: 'Elysionunlogged4 / 5Defender Torso, Defender Gloves',
      grid: [
        ['Attacker', '0/4', '–', '–', '–'],
        ['Defender', '–', '3/1', '1/0', '–'],
        ['Supporter', '–', '–', '–', '–'],
      ],
    },
    {
      says: 'Tetra3 / 5',
      grid: [
        ['Attacker', '2/2', '–', '–', '–'],
        ['Defender', '–', '–', '–', '–'],
        ['Supporter', '–', '–', '–', '1/3'],
      ],
    },
  ])
  // In the order of the game's bag, not of the sheet.
  expect(text(unused(app).get('summary'))).toBe('Unused (2)')
  expect(tiles(app)).toEqual([
    'Elysion Attacker Helmet, 4 unused',
    'Tetra Supporter Boots, 2 unused',
  ])
  expect(text(app)).not.toContain('Unplaced')
})

it('orders the unused pieces by manufacturer, class and slot', async () => {
  seed(
    piece('Abnormal Attacker Helmet', 1, 0),
    piece('Missilis Supporter Helmet', 1, 0),
    piece('Missilis Attacker Boots', 1, 0),
    piece('Missilis Attacker Torso', 1, 0),
  )
  expect(tiles(await open())).toEqual([
    'Missilis Attacker Torso, 1 unused',
    'Missilis Attacker Boots, 1 unused',
    'Missilis Supporter Helmet, 1 unused',
    'Abnormal Attacker Helmet, 1 unused',
  ])
})

it('folds a long list of unused pieces', async () => {
  const all = ['Attacker', 'Defender', 'Supporter'].flatMap((c) =>
    ['Helmet', 'Torso', 'Gloves', 'Boots'].map((s) => piece(`Tetra ${c} ${s}`, 1, 0)),
  )
  seed(...all)
  const app = await open()
  expect(text(unused(app).get('summary'))).toBe('Unused (12)')
  expect(unused(app).attributes('open')).toBeDefined()
  app.unmount()

  seed(...all, piece('Pilgrim Attacker Helmet', 1, 0))
  await readCache.clear()
  const longer = await open()
  expect(text(unused(longer).get('summary'))).toBe('Unused (13)')
  expect(unused(longer).attributes('open')).toBeUndefined()
})

it('says when every piece is worn', async () => {
  seed(piece('Tetra Attacker Helmet', 1, 1))
  const app = await open()
  expect(text(unused(app))).toBe('UnusedEvery logged piece is worn.')
})

it('lists the rows it cannot place', async () => {
  seed(piece('Tetra Attacker Helmet', 1, 1), piece('Tetra Attacker Hat', 2, 0), {
    ...piece('Elysium Attacker Boots', 1, 0),
    class: '',
  })
  const app = await open()
  const section = app.findAll('section').find((s) => text(s).startsWith('Unplaced'))!
  expect(text(section.get('h3'))).toBe('Unplaced (2)')
  expect(section.findAll('li').map(text)).toEqual([
    'Tetra / Attacker / Hat: worn 0 / haul 2',
    'Elysium / (blank) / Boots: worn 0 / haul 1',
  ])
  expect(tiles(app)).toEqual([])
})

it('says when nothing is logged', async () => {
  seed()
  const app = await open()
  expect(text(app.get('main'))).toBe('JournalEquipNothing logged yet.')
})

it('says when the sheet cannot be read', async () => {
  const api = seed(piece('Tetra Attacker Helmet', 1, 1))
  const away = () => Promise.reject(new Error('Google is away.'))
  useSheetsApi({ ...api, getValues: away, batchGetValues: away })
  const app = await openApp('/journal/equip')
  await says(app, 'Reading the sheet…')
  await vi.waitFor(() => expect(text(app.get('main [role=alert]'))).toBe('Google is away.'))
  expect(text(app)).not.toContain('Nothing logged yet.')
})
