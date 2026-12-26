import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { FURNACE_TAB, GEAR_TAB, SPREADSHEETS } from '@/config/sheets'
import { useSheetsApi } from '@/stores/authStore'
import { useGearStore } from '@/stores/gearStore'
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
import { fillSheet, logged, rows } from '@/testing/sheet'

it('folds a finished card, opens the next one and counts progress', async () => {
  const app = await openApp('/journal/gear')
  useGearStore().setCount(2)
  await app.vm.$nextTick()
  const first = () => app.get('#gear-card-0')
  const edit = () => first().find('[aria-label^="Edit Item 1"]')
  expect(text(first())).not.toContain('Pick the')

  for (const part of ['slot', 'manufacturer', 'class'])
    await group(app, `Item 1 Gear ${part}`).get('button').trigger('click')
  // The last pick is seen for a beat first.
  expect(edit().exists()).toBe(false)
  await vi.waitFor(() => expect(edit().exists()).toBe(true))
  expect(text(app)).toContain('Finish item 2 ›')

  await edit().trigger('click')
  expect(edit().exists()).toBe(false)
})

describe('the Gear page', () => {
  const TODAY = '2026-12-20'
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) })
    reduceMotion()
  })
  afterEach(() => void vi.useRealTimers())

  const AUDIT_TAB = SPREADSHEETS.find((s) => s.name === 'Journal')!.audit
  const seed = () => fillSheet(rows(GEAR_TAB), rows(FURNACE_TAB))
  const open = () => openApp('/journal/gear')

  const tap = (app: App, where: string, what: string) => press(group(app, where), what)
  /** Picks a piece, such as "Tetra Attacker Helmet". */
  async function pick(app: App, where: string, piece: string) {
    const [manufacturer, classType, slot] = piece.split(' ')
    await tap(app, `${where} slot`, slot)
    await tap(app, `${where} manufacturer`, manufacturer)
    await tap(app, `${where} class`, classType)
  }
  const pickItem = (app: App, n: number, piece: string) => pick(app, `Item ${n} Gear`, piece)

  const items = (app: App) => app.findAll('section[id^=gear-card-]')
  /** What each card holds: its piece once whole, or nothing. */
  const pieces = (app: App) => items(app).map((card) => text(card.get('p[role=status]')))
  /** The cards that show their pickers. */
  const opened = (app: App) =>
    items(app)
      .filter((card) => card.find('[role=group]').exists())
      .map((card) => card.attributes('aria-label'))
  const source = (app: App) => text(group(app, 'Source').get('[aria-pressed=true]'))
  const undoable = (app: App) => app.find('.savebar [role=status]')

  /** A page with these pieces picked. */
  async function filled(...given: string[]) {
    const app = await open()
    for (const [i, piece] of given.entries()) {
      if (i) await press(app, 'Add another')
      await pickItem(app, i + 1, piece)
    }
    return app
  }

  it('logs the items of an opening', async () => {
    const api = seed()
    const app = await open()
    expect(field(app, 'Date').element.value).toBe(TODAY)
    expect(source(app)).toBe('Arms')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Finish item 1 ›')
    await pickItem(app, 1, 'Tetra Attacker Helmet')
    expect(canSave(app)).toBe(true)
    await press(app, 'Add another')
    expect(canSave(app)).toBe(false)
    expect(text(app)).toContain('Finish item 2 ›')
    await pickItem(app, 2, 'Pilgrim Supporter Boots')
    expect(pieces(app)).toEqual([
      'Item 1: Tetra Attacker Helmet',
      'Item 2: Pilgrim Supporter Boots',
    ])
    await field(app, 'Date').setValue('2026-12-18')
    expect(text(app.get('main header'))).toContain('18')
    expect(text(saveButton(app))).toBe('Save 2 items')
    await saveButton(app).trigger('click')

    await says(app, 'Saved 2 items to Gear:Tetra Attacker HelmetPilgrim Supporter Boots')
    expect(await logged(api, GEAR_TAB)).toEqual([
      ['2026-12-18', 'Manufacturer Arms', 'Attacker', 'Tetra', 'Helmet'],
      ['2026-12-18', 'Manufacturer Arms', 'Supporter', 'Pilgrim', 'Boots'],
    ])
    expect(await logged(api, FURNACE_TAB)).toEqual([])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Gear', "'Gear'!A2:E3", '2'],
    ])
    // One blank item is left.
    expect(pieces(app)).toEqual([''])
    expect(canSave(app)).toBe(false)
  })

  it('logs a furnace attempt, one piece at a time', async () => {
    const api = seed()
    const app = await open()
    await tap(app, 'Source', 'Arms Furnace')
    const groups = () =>
      items(app)[0]
        .findAll('[role=group]')
        .map((g) => g.attributes('aria-label'))
    const asks = (piece: string) =>
      ['slot', 'manufacturer', 'class'].map((part) => `Item 1 ${piece} ${part}`)
    const target = 'Item 1 target manufacturer'
    expect(groups()).toEqual([target, ...asks('Sacrifice 1')])
    await tap(app, target, 'Pilgrim')

    await pick(app, 'Item 1 Sacrifice 1', 'Tetra Attacker Helmet')
    await vi.waitFor(() => expect(groups()).toEqual([target, ...asks('Sacrifice 2')]))
    await press(app, 'Sacrifice 2 same as 1')
    // The result is always the target's, so its manufacturer is not asked.
    const result = ['Item 1 Result slot', 'Item 1 Result class']
    await vi.waitFor(() => expect(groups()).toEqual([target, ...result]))
    expect(text(app)).not.toContain('Sacrifice 2 same as 1')

    // A folded sacrifice opens again. The result stays in reach, and the first one keeps its picks.
    await press(app, 'Edit sacrifice 2: Tetra Attacker Helmet')
    expect(groups()).toEqual([target, ...asks('Sacrifice 2'), ...result])
    await tap(app, 'Item 1 Sacrifice 2 slot', 'Boots')
    await tap(app, 'Item 1 Sacrifice 2 class', 'Defender')
    button(app, 'Edit sacrifice 1: Tetra Attacker Helmet')

    await tap(app, 'Item 1 Result slot', 'Gloves')
    expect(canSave(app)).toBe(false)
    await tap(app, 'Item 1 Result class', 'Supporter')
    expect(pieces(app)).toEqual(['Item 1: Pilgrim Supporter Gloves'])
    await saveButton(app).trigger('click')

    await says(app, 'Saved 1 item to Gear:Pilgrim Supporter Gloves')
    expect(text(app)).toContain(
      'Saved 1 attempt to Furnace:Pilgrim from Tetra Attacker Helmet + Tetra Defender Boots',
    )
    expect(await logged(api, GEAR_TAB)).toEqual([
      [TODAY, 'Manufacturer Arms Furnace', 'Supporter', 'Pilgrim', 'Gloves'],
    ])
    expect(await logged(api, FURNACE_TAB)).toEqual([
      [
        TODAY,
        'Pilgrim',
        ...['Attacker', 'Tetra', 'Helmet'],
        ...['Defender', 'Tetra', 'Boots'],
        ...['Supporter', 'Gloves'],
      ],
    ])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Gear', "'Gear'!A2:E2, 'Furnace'!A2:J2", '2'],
    ])
  })

  it('holds the result back again when a furnace item starts over', async () => {
    seed()
    const app = await open()
    await tap(app, 'Source', 'Arms Furnace')
    const result = () => app.find('[aria-label="Item 1 Result slot"]').exists()
    const sacrifice = async () => {
      await pick(app, 'Item 1 Sacrifice 1', 'Tetra Attacker Helmet')
      await press(app, 'Sacrifice 2 same as 1')
      // Not under the tap that finished it.
      expect(result()).toBe(false)
      await vi.waitFor(() => expect(result()).toBe(true))
    }
    await sacrifice()
    await press(app, 'Clear Item 1')
    await sacrifice()
  })

  it('gives a sacrifice a beat before it folds', async () => {
    reduceMotion(false)
    seed()
    const app = await open()
    await tap(app, 'Source', 'Arms Furnace')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await pick(app, 'Item 1 Sacrifice 1', 'Tetra Attacker Helmet')
    const folded = () => app.find('[aria-label="Edit sacrifice 1: Tetra Attacker Helmet"]').exists()
    await vi.advanceTimersByTimeAsync(800)
    expect(folded()).toBe(false)
    await vi.advanceTimersByTimeAsync(100)
    expect(folded()).toBe(true)
  })

  it('starts the next furnace attempt on the same target', async () => {
    seed()
    const app = await open()
    await tap(app, 'Source', 'Arms Furnace')
    await tap(app, 'Item 1 target manufacturer', 'Pilgrim')
    await press(app, 'Add another')
    const target = group(app, 'Item 2 target manufacturer').get('[aria-pressed=true]')
    expect(target.attributes('aria-label')).toBe('Pilgrim')
  })

  it('removes an item and puts it back', async () => {
    seed()
    const app = await filled(
      'Tetra Attacker Helmet',
      'Elysion Defender Torso',
      'Pilgrim Supporter Boots',
    )
    const all = pieces(app)
    await press(app, 'Remove Item 2')
    expect(pieces(app)).toEqual([
      'Item 1: Tetra Attacker Helmet',
      'Item 2: Pilgrim Supporter Boots',
    ])
    expect(text(undoable(app))).toBe('Removed #2. Undo')
    await press(app, 'Undo')
    expect(pieces(app)).toEqual(all)
    expect(undoable(app).exists()).toBe(false)
    // The one put back is open, the others are folded.
    expect(opened(app)).toEqual(['Item 2'])
  })

  it('keeps the same item open when an earlier one is removed', async () => {
    seed()
    const app = await filled(
      'Tetra Attacker Helmet',
      'Elysion Defender Torso',
      'Pilgrim Supporter Boots',
      'Abnormal Attacker Gloves',
    )
    await press(app, 'Edit Item 3: Pilgrim Supporter Boots')
    expect(opened(app)).toEqual(['Item 3'])
    await press(app, 'Remove Item 2')
    expect(opened(app)).toEqual(['Item 2'])
    expect(pieces(app)[1]).toBe('Item 2: Pilgrim Supporter Boots')
  })

  it('leaves an item open while its picks are changed', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet')
    await press(app, 'Add another')
    await press(app, 'Edit Item 1: Tetra Attacker Helmet')
    await tap(app, 'Item 1 Gear slot', 'Boots')
    expect(opened(app)).toEqual(['Item 1', 'Item 2'])
  })

  it('leaves the user where they went during the beat', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet')
    await press(app, 'Add another')
    await press(app, 'Add another')
    reduceMotion(false)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await pickItem(app, 3, 'Elysion Defender Torso')
    expect(opened(app)).toEqual(['Item 2', 'Item 3'])
    await press(app, 'Edit Item 1: Tetra Attacker Helmet')
    await vi.advanceTimersByTimeAsync(1_000)
    expect(opened(app)).toEqual(['Item 1', 'Item 2'])
  })

  it('has no Undo left after a save', async () => {
    const api = seed()
    const app = await filled('Tetra Attacker Helmet', 'Elysion Defender Torso')
    await press(app, 'Remove Item 2')
    const top = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    await saveButton(app).trigger('click')
    await says(app, 'Saved 1 item to Gear')
    expect(undoable(app).exists()).toBe(false)
    expect(top).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
    expect(await logged(api, GEAR_TAB)).toHaveLength(1)
  })

  it('clears the first item and puts it back', async () => {
    seed()
    const app = await open()
    expect(items(app)[0].find('[aria-label="Clear Item 1"]').exists()).toBe(false)
    await pickItem(app, 1, 'Tetra Attacker Helmet')
    await press(app, 'Clear Item 1')
    expect(pieces(app)).toEqual([''])
    expect(text(undoable(app))).toBe('Cleared #1. Undo')
    await press(app, 'Undo')
    expect(pieces(app)).toEqual(['Item 1: Tetra Attacker Helmet'])
  })

  it('drops the Undo at the next pick or item, and after 8 seconds', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet', 'Elysion Defender Torso')
    const removed = async () => {
      await press(app, 'Remove Item 2')
      expect(undoable(app).exists()).toBe(true)
    }
    await removed()
    await press(app, 'Add another')
    expect(undoable(app).exists()).toBe(false)
    await removed()
    await tap(app, 'Item 1 Gear slot', 'Boots')
    expect(undoable(app).exists()).toBe(false)

    await press(app, 'Add another')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await removed()
    await vi.advanceTimersByTimeAsync(7_999)
    expect(undoable(app).exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(undoable(app).exists()).toBe(false)

    // Each removal gets its own 8 seconds.
    await press(app, 'Add another')
    await removed()
    await vi.advanceTimersByTimeAsync(5_000)
    await press(app, 'Clear Item 1')
    await vi.advanceTimersByTimeAsync(5_000)
    expect(text(undoable(app))).toBe('Cleared #1. Undo')
  })

  it('starts over on another source, until that is undone', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet', 'Elysion Defender Torso')
    const all = pieces(app)
    await tap(app, 'Source', 'Arms')
    expect(pieces(app)).toEqual(all)
    await tap(app, 'Source', 'Selection Box')
    expect(source(app)).toBe('Selection Box')
    expect(pieces(app)).toEqual(['', ''])
    expect(text(undoable(app))).toBe('Switched source and cleared the items. Undo')
    await press(app, 'Undo')
    expect(source(app)).toBe('Arms')
    expect(pieces(app)).toEqual(all)

    // With nothing picked there is nothing to undo.
    await tap(app, 'Source', 'Selection Box')
    await tap(app, 'Source', 'Arms')
    expect(undoable(app).exists()).toBe(false)
  })

  it('copies the item above from a selection box', async () => {
    const api = seed()
    const app = await open()
    await tap(app, 'Source', 'Selection Box')
    await pickItem(app, 1, 'Tetra Attacker Helmet')
    expect(text(app)).not.toContain('Same as #')
    await press(app, 'Add another')
    await press(app, 'Add another')
    await press(app, 'Remove Item 3')
    await press(app, 'Same as #1')
    expect(undoable(app).exists()).toBe(false)
    expect(text(app)).not.toContain('Same as #')
    expect(pieces(app)).toEqual(['Item 1: Tetra Attacker Helmet', 'Item 2: Tetra Attacker Helmet'])
    await saveButton(app).trigger('click')
    await says(app, 'Saved 2 items to Gear')
    const row = [TODAY, 'Manufacturer Selection Box', 'Attacker', 'Tetra', 'Helmet']
    expect(await logged(api, GEAR_TAB)).toEqual([row, row])
    expect(await logged(api, AUDIT_TAB)).toEqual([
      [`${TODAY} 19:00:00`, 'Gear', "'Gear'!A2:E3", '2'],
    ])
  })

  it('opens the next blank item after a copy, and offers no copy on other sources', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet')
    await press(app, 'Add another')
    expect(text(app)).not.toContain('Same as #')
    await tap(app, 'Source', 'Selection Box')
    await pickItem(app, 1, 'Tetra Attacker Helmet')
    await press(app, 'Add another')
    await press(items(app)[1], 'Same as #1')
    expect(opened(app)).toEqual(['Item 3'])
  })

  it('brings up the next blank item once one is whole, picked or copied', async () => {
    seed()
    const app = await open()
    await tap(app, 'Source', 'Selection Box')
    await press(app, 'Add another')
    await press(app, 'Add another')
    const seen: Element[] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      seen.push(this)
    })
    await pickItem(app, 1, 'Tetra Attacker Helmet')
    await vi.waitFor(() => expect(seen).toEqual([items(app)[1].element]))
    await press(items(app)[1], 'Same as #1')
    await vi.waitFor(() => expect(seen).toEqual([items(app)[1].element, items(app)[2].element]))
  })

  it('takes ten items at most', async () => {
    seed()
    const app = await open()
    for (let n = 2; n <= 10; n++) await press(app, 'Add another')
    expect(items(app)).toHaveLength(10)
    expect(text(app)).toContain('10 items is the most one save takes.')
    expect(app.findAll('button').map(text)).not.toContain('Add another')
    await press(app, 'Remove Item 10')
    button(app, 'Add another')
  })

  it('leads to what is missing', async () => {
    seed()
    const app = await filled('Tetra Attacker Helmet')
    await press(app, 'Add another')
    await press(app, 'Edit Item 1: Tetra Attacker Helmet')
    const second = () => items(app)[1].element
    const seen: Element[] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      seen.push(this)
    })
    await press(app, 'Finish item 2 ›')
    await vi.waitFor(() => expect(seen).toEqual([second()]))
    button(app, 'Edit Item 1: Tetra Attacker Helmet')

    await field(app, 'Date').setValue('')
    expect(canSave(app)).toBe(false)
    await press(app, 'Pick a date to save.')
    expect(document.activeElement).toBe(field(app, 'Date').element)
  })

  it('keeps the items of a save that failed', async () => {
    const api = seed()
    const app = await filled('Tetra Attacker Helmet')
    useSheetsApi({
      ...api,
      batchUpdateValues: () => Promise.reject(new Error('Google said no.')),
    })
    await saveButton(app).trigger('click')
    expect(text(saveButton(app))).toBe('Saving…')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe('Google said no.'))
    expect(pieces(app)).toEqual(['Item 1: Tetra Attacker Helmet'])
    expect(text(app)).not.toContain('Saved')
    for (const tab of [GEAR_TAB, AUDIT_TAB]) expect(await logged(api, tab)).toEqual([])

    useSheetsApi(api)
    await press(app, 'Try again: Save 1 item')
    await says(app, 'Saved 1 item to Gear')
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(await logged(api, GEAR_TAB)).toHaveLength(1)
  })
})
