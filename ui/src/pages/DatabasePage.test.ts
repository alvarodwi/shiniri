import { describe, expect, it, vi } from 'vitest'

import { router } from '@/router'
import { readCache, useSheetsApi } from '@/stores/authStore'
import { button, group, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { scroll, stack } from '@/testing/browser'
import { cutOut, serveImage } from '@/testing/images'
import { costumes, failing, fillSheet, nikkes } from '@/testing/sheet'

const NIKKES = nikkes(
  { nikke: 'Undated', releaseDate: '', resourceId: '' },
  { nikke: 'Rapi', releaseDate: '2022-11-04', resourceId: '10' },
  {
    nikke: 'Anis',
    releaseDate: '2025-07-01',
    resourceId: '11',
    element: 'Water',
    limited: true,
    overspec: true,
  },
  { nikke: 'Neon', releaseDate: '2024-01-01', resourceId: '12', rarity: 'SR', burst: 'AllStep' },
  { nikke: 'Letters', releaseDate: 'TBA', resourceId: 'soon', element: 'Void' },
)
const skin = (rid: number, index: number) => `character/mi/mi_c0${rid}_0${index}_s.webp`
const COSTUMES = costumes(
  { costumeName: 'Sea', grade: 'Gold', image: skin(10, 2), owned: false, priceUsd: 19.99 },
  { costumeName: 'Red', image: skin(10, 1), priceUsd: 9.99 },
  { costumeName: '', image: skin(10, 3), owned: false, priceUsd: 'Free' },
  { costumeName: 'Pass', image: skin(10, 4), owned: false, priceUsd: '' },
)

async function openDatabase() {
  fillSheet(NIKKES, COSTUMES)
  const app = await openApp('/info/database')
  await says(app, '5 of 5')
  return app
}
const TILE = 'main ul.grid > li'
const tiles = (app: App) => app.findAll(TILE)
const count = (app: App) => text(app.get('main [role=status]'))
const names = (app: App) => tiles(app).map((t) => t.get('.truncate').text())
const search = (app: App) => app.get('input[type=search]')
const viewer = (app: App) => app.get('dialog')
const at = (app: App) => viewer(app).attributes('aria-label')
const front = (app: App) => viewer(app).get('.front')
const back = (app: App) => viewer(app).get('.back')
const note = (app: App) => text(back(app))
const print = (app: App) => front(app).get<HTMLImageElement>('img')
/** Whether the details are up; the face turned away can't be reached. */
function turned(app: App) {
  const [art, details] = [front(app), back(app)].map((f) => f.attributes('inert') === undefined)
  expect(art, 'One face in reach at a time').toBe(!details)
  return details
}

async function openPrint(app: App, name: string) {
  await tiles(app)[names(app).indexOf(name)].get('button').trigger('click')
  expect(viewer(app).element).toHaveProperty('open', true)
  expect(at(app)).toBe(name)
}

describe('the list', () => {
  it('shows every Nikke, the newest first and those without a date last', async () => {
    const app = await openDatabase()
    expect(names(app)).toEqual(['Anis', 'Neon', 'Rapi', 'Undated', 'Letters'])
    expect(text(tiles(app)[0])).toContain('Limited')
    expect(text(tiles(app)[1])).not.toContain('Limited')
  })

  it('searches by name, and says when no Nikke matches', async () => {
    const app = await openDatabase()
    await search(app).setValue('an')
    expect(names(app)).toEqual(['Anis'])
    expect(count(app)).toBe('1 of 5')
    await search(app).setValue('zzz')
    expect(count(app)).toBe('0 of 5')
    expect(text(app)).toContain('No Nikke matches this combination.')
  })

  it('filters by attribute, rarity and what is limited', async () => {
    const app = await openDatabase()
    await press(app, 'Filters')
    await press(group(app, 'Rarity'), 'SSR')
    expect(names(app)).toEqual(['Anis', 'Rapi', 'Undated', 'Letters'])
    await press(group(app, 'Element'), 'Fire')
    await press(group(app, 'Element'), 'Water')
    expect(names(app)).toEqual(['Anis', 'Rapi', 'Undated'])
    await press(group(app, 'Only'), 'Limited')
    expect(names(app)).toEqual(['Anis'])
    expect(count(app)).toBe('1 of 5')
    await press(app, 'Clear filters')
    expect(count(app)).toBe('5 of 5')
  })

  it('shows more near the bottom, and starts over when the search or a filter changes', async () => {
    stack(TILE, 100)
    fillSheet(nikkes(...Array.from({ length: 60 }, (_, i) => ({ nikke: `Nikke ${i}` }))))
    const app = await openApp('/info/database')
    await says(app, '60 of 60')
    const shows = (n: number) => vi.waitFor(() => expect(tiles(app)).toHaveLength(n))
    await shows(24)
    scroll(1500)
    await shows(48)
    await press(app, 'Top')
    await vi.waitFor(() => expect(window.scrollY).toBe(0))
    await search(app).setValue('nikke')
    await shows(24)
    scroll(1500)
    await shows(48)
    scroll(0)
    await press(app, 'Filters')
    await press(group(app, 'Element'), 'Fire')
    await shows(24)
  })

  it('shows the name for art that is missing', async () => {
    const app = await openDatabase()
    const [anis, , , undated, letters] = tiles(app)
    expect(anis.get('img').attributes('src')).toContain('/mi/mi_c011_00_s.webp')
    await anis.get('img').trigger('error')
    expect(text(anis)).toBe('Anis Limited Anis')
    expect(text(undated)).toBe('UndatedUndated')
    expect(text(letters)).toBe('LettersLetters')
  })
})

describe('reading the sheet', () => {
  it('says that the list is empty', async () => {
    fillSheet(nikkes())
    const app = await openApp('/info/database')
    expect(text(app)).toContain('Reading the Nikkes…')
    expect(text(app.get('main [aria-live]'))).toBe('Reading the Nikkes')
    expect(app.get('main').attributes('aria-busy')).toBe('true')
    await says(app, 'No Nikke in the list yet.')
    expect(text(app)).not.toContain('Reading the Nikkes')
  })

  it('says that a read failed, and reads again on the next visit', async () => {
    const api = fillSheet(NIKKES)
    useSheetsApi(failing(api, 'NikkeDatabase'))
    const app = await openApp('/info/database')
    await vi.waitFor(() => app.get('[role=alert]'))
    expect(text(app.get('[role=alert]'))).toContain('Google is away.')
    expect(text(app)).not.toContain('No Nikke in the list yet.')

    useSheetsApi(api)
    await press(app, 'Try again')
    await says(app, '5 of 5')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('keeps the list when a later read fails', async () => {
    const app = await openDatabase()
    await router.push('/gacha/banners')
    await readCache.clear()
    useSheetsApi(failing(fillSheet(NIKKES), 'NikkeDatabase'))
    await router.push('/info/database')
    await vi.waitFor(() => app.get('[role=alert]'))
    expect(tiles(app)).toHaveLength(5)
  })

  it('shows only the base art when the costumes cannot be read', async () => {
    useSheetsApi(failing(fillSheet(NIKKES, COSTUMES), 'CostumeDatabase'))
    const app = await openApp('/info/database')
    await says(app, '5 of 5')
    expect(app.find('[role=alert]').exists()).toBe(false)
    await openPrint(app, 'Rapi')
    expect(viewer(app).findAll('.skins button')).toHaveLength(0)
    expect(print(app).attributes('src')).toContain('/full/c010_00.webp')
  })
})

describe('a print', () => {
  it('has no release line for a date that is not one', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Letters')
    expect(note(app)).not.toContain('Released')
  })

  it('names the Nikke with its details', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Anis')
    expect(note(app)).toBe('LimitedOverspecSSRAnis Released 1 July 2025BaseArt')
    expect(
      viewer(app)
        .findAll('.icons img')
        .map((i) => i.attributes('alt')),
    ).toEqual([
      'manufacturer: ELYSION',
      'class: Attacker',
      'weapon: AR',
      'element: Water',
      'burst: Step3',
    ])
    expect(
      viewer(app)
        .findAll('.icon-slot')
        .map((i) => i.attributes('title')),
    ).toEqual(['Elysion', 'Attacker', 'AR', 'Water', 'III'])
    // Without a costume there is nothing to pick.
    expect(viewer(app).findAll('.skins button')).toHaveLength(0)
  })

  it('leaves out an attribute that the sheet does not have', async () => {
    fillSheet(nikkes({ nikke: 'Rapi', burst: '' }))
    const app = await openApp('/info/database')
    await says(app, '1 of 1')
    await openPrint(app, 'Rapi')
    const icon = (key: string) => viewer(app).get(`.icons img[alt^="${key}"]`)
    expect(icon('weapon').isVisible()).toBe(true)
    expect(icon('burst').isVisible()).toBe(false)
  })

  it('changes the costume, and says what one costs that is not owned', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Rapi')
    const skins = viewer(app).findAll('.skins button')
    expect(skins.map((s) => s.attributes('aria-label'))).toEqual([
      'Base',
      'Red',
      'Sea · Gold, not owned',
      'Skin 3, not owned',
      'Pass, not owned',
    ])
    expect(skins.map(text)).toEqual(['', '', '$19.99', 'Free', ''])
    expect(skins[0].attributes('aria-pressed')).toBe('true')

    await press(viewer(app), 'Red')
    expect(print(app).attributes('src')).toContain('/full/c010_01.webp')
    expect(skins.map((s) => s.attributes('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
    ])
    expect(note(app)).toMatch(/2022RedArt$/)
    await press(viewer(app), 'Sea · Gold, not owned')
    expect(note(app)).toMatch(/2022Sea · Gold · not owned · \$19\.99Art$/)
    await press(viewer(app), 'Skin 3, not owned')
    expect(note(app)).toMatch(/2022Skin 3 · not owned · FreeArt$/)
    await press(viewer(app), 'Pass, not owned')
    expect(note(app)).toMatch(/2022Pass · not ownedArt$/)
  })

  it('moves to its neighbours in the filtered order, back on the base art', async () => {
    const app = await openDatabase()
    await press(app, 'Filters')
    await press(group(app, 'Element'), 'Fire')
    await openPrint(app, 'Neon')
    expect(text(viewer(app))).toContain('1 of 3')
    expect(button(viewer(app), 'Previous Nikke').element.disabled).toBe(true)
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    expect(at(app)).toBe('Neon')

    await press(viewer(app), 'Next Nikke')
    expect(at(app)).toBe('Rapi')
    await press(viewer(app), 'Red')
    await viewer(app).trigger('keydown', { key: 'ArrowRight' })
    expect(at(app)).toBe('Undated')
    expect(button(viewer(app), 'Next Nikke').element.disabled).toBe(true)
    await press(viewer(app), 'Previous Nikke')
    expect(at(app)).toBe('Rapi')
    expect(print(app).attributes('src')).toContain('/full/c010_00.webp')
  })

  it('keeps its place among Nikkes that have no art number yet', async () => {
    fillSheet(nikkes(...['Rapi', 'Anis', 'Neon'].map((nikke) => ({ nikke, resourceId: '' }))))
    const app = await openApp('/info/database')
    await says(app, '3 of 3')
    await openPrint(app, 'Anis')
    expect(text(viewer(app))).toContain('2 of 3')
    await press(viewer(app), 'Next Nikke')
    expect(at(app)).toBe('Neon')
  })

  it('closes, and opens the next one on its base art', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Rapi')
    await press(viewer(app), 'Red')
    await press(viewer(app), 'Close')
    expect(viewer(app).element).toHaveProperty('open', false)
    expect(text(viewer(app))).toBe('')
    await openPrint(app, 'Rapi')
    expect(print(app).attributes('src')).toContain('/full/c010_00.webp')
  })

  it('turns to its details and back', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Anis')
    expect(turned(app)).toBe(false)
    // The front is one button, so its label says what the icons show.
    expect(front(app).attributes('aria-label')).toBe(
      'Anis. Elysion, Attacker, AR, Water, Burst III. Show details',
    )
    await front(app).trigger('click')
    expect(turned(app)).toBe(true)
    await press(viewer(app), 'Art')
    expect(turned(app)).toBe(false)
  })

  it('turns back to the art for another skin, another Nikke and the next visit', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Rapi')
    await front(app).trigger('click')
    await press(viewer(app), 'Red')
    expect(turned(app)).toBe(false)

    await front(app).trigger('click')
    await press(viewer(app), 'Next Nikke')
    expect(turned(app)).toBe(false)

    await front(app).trigger('click')
    await press(viewer(app), 'Close')
    await openPrint(app, 'Rapi')
    expect(turned(app)).toBe(false)
  })

  it('falls back to the small art, then to the name, and to a number in the strip', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Rapi')
    await print(app).trigger('error')
    expect(print(app).attributes('src')).toContain('/mi/mi_c010_00_s.webp')
    await print(app).trigger('error')
    expect(text(front(app).get('.ink-soft'))).toBe('Rapi')
    expect(back(app).find('img').exists()).toBe(false)
    const red = button(viewer(app), 'Red')
    await red.get('img').trigger('error')
    expect(text(red)).toBe('1')
    await red.trigger('click')
    expect(print(app).attributes('src')).toContain('/full/c010_01.webp')

    await press(viewer(app), 'Next Nikke')
    expect(text(front(app).get('.ink-soft'))).toBe('Undated')
    expect(note(app)).toBe('SSRUndatedArt')
  })

  it('scales the art to its figure once it loads', async () => {
    const app = await openDatabase()
    await openPrint(app, 'Rapi')
    expect(print(app).element.style.height).toBe('100%')
    serveImage(print(app).attributes('src')!, cutOut([8, 8], [3, 2, 4, 6]))
    await print(app).trigger('load')
    expect(print(app).element.style.height).toBe('260%')
    // Another skin starts unscaled, until it loads too.
    await press(viewer(app), 'Red')
    expect(print(app).element.style.height).toBe('100%')
  })
})
