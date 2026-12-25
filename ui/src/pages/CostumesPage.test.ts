import { describe, expect, it, vi } from 'vitest'

import { readCache, useSheetsApi } from '@/stores/authStore'
import { button, field, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { scroll, stack } from '@/testing/browser'
import { cutOut, serveImage } from '@/testing/images'
import { costumes, failing, fillSheet } from '@/testing/sheet'

const PRINT = 'main section li'
const shown = (app: App) => app.findAll(PRINT).length
const shows = (app: App, n: number) => vi.waitFor(() => expect(shown(app)).toBe(n))

async function openAlbum() {
  stack(PRINT, 100)
  fillSheet(
    costumes(...Array.from({ length: 60 }, (_, i) => ({ nikke: i < 30 ? 'Rapi' : 'Anis' }))),
  )
  const app = await openApp('/gacha/costumes')
  await says(app, '60 owned')
  return app
}

it('shows more costumes near the bottom, and starts over when the search changes', async () => {
  const app = await openAlbum()
  await shows(app, 24)
  scroll(1000)
  await app.vm.$nextTick()
  expect(shown(app)).toBe(24)
  scroll(1500)
  await shows(app, 48)
  expect(text(app)).not.toContain('End of the album')
  // A taller window can bring the end near without a scroll.
  vi.stubGlobal('innerHeight', 3000)
  window.dispatchEvent(new Event('resize'))
  await shows(app, 60)
  expect(text(app)).toContain('End of the album')

  vi.unstubAllGlobals()
  scroll(0)
  await field(app, 'Search').setValue('rapi')
  await says(app, '30 of 60 shown')
  await shows(app, 24)
})

it('goes back to the top of a long list, and into the search on a pointer device', async () => {
  const app = await openAlbum()
  scroll(600)
  await app.vm.$nextTick()
  expect(() => button(app, 'Top')).toThrow()
  scroll(601)
  await app.vm.$nextTick()
  await press(app, 'Top')
  await vi.waitFor(() => expect(window.scrollY).toBe(0))
  expect(document.activeElement).toBe(field(app, 'Search').element)
  scroll(0)
  await app.vm.$nextTick()
  expect(() => button(app, 'Top')).toThrow()
})

it('leaves the search alone on a touch screen, where it would raise the keyboard', async () => {
  const app = await openAlbum()
  scroll(700)
  await app.vm.$nextTick()
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
  await press(app, 'Top')
  expect(document.activeElement).not.toBe(field(app, 'Search').element)
})

const RED = 'character/mi/mi_c010_01_s.webp'
const SEA = 'character/mi/mi_c011_02_s.webp'
/** Three owned costumes over two months and one without a date, and one that is not owned. */
const SHELF = costumes(
  { nikke: 'Rapi', costumeName: 'Classic', releaseDate: '', priceUsd: '' },
  {
    nikke: 'Rapi',
    costumeName: 'Red\u00a0Dress',
    grade: 'Gold',
    source: 'Costume Shop',
    image: RED,
    releaseDate: '2026-11-05',
    priceUsd: 19.99,
  },
  { nikke: 'Anis', costumeName: 'Sea', image: SEA, releaseDate: '2026-12-01', priceUsd: 'Free' },
  { nikke: 'Neon', costumeName: 'Star', releaseDate: '2026-11-20', priceUsd: 9.99 },
  { nikke: 'Emma', costumeName: 'Not mine', owned: false, priceUsd: 59.99 },
)

async function openShelf(...tabs: Parameters<typeof fillSheet>) {
  fillSheet(...(tabs.length ? tabs : [SHELF]))
  const app = await openApp('/gacha/costumes')
  await says(app, 'owned')
  return app
}
const month = (app: App, name: string) => app.get(`main section[aria-label="${name}"]`)
const months = (app: App) => app.findAll('main section h3').map(text)
const names = (within: Pick<App, 'findAll'>) =>
  within.findAll('li button').map((b) => b.attributes('aria-label'))
const viewer = (app: App) => app.get('dialog')
/** The two faces of the print; the one turned away can't be reached. */
const front = (app: App) => viewer(app).get('.front')
const back = (app: App) => viewer(app).get('.back')
function turned(app: App) {
  const [art, details] = [front(app), back(app)].map((f) => f.attributes('inert') === undefined)
  expect(art, 'One face in reach at a time').toBe(!details)
  return details
}

describe('the album', () => {
  it('groups the owned costumes by month, newest first, with the total spent', async () => {
    const app = await openShelf()
    expect(months(app)).toEqual(['December 2026 · 1', 'November 2026 · 2', 'Undated · 1'])
    expect(names(month(app, 'November 2026'))).toEqual(['Neon, Star', 'Rapi, Red\u00a0Dress'])
    expect(text(app)).toContain('4 owned · $29.98 spent')
    await field(app, 'Search').setValue('  ')
    expect(text(app)).toContain('4 owned · $29.98 spent')
    expect(text(app)).not.toContain('Not mine')
    expect(text(app)).toContain('End of the album')
  })

  it('puts a price on a print only when the sheet has one', async () => {
    const app = await openShelf()
    expect(text(button(app, 'Anis, Sea'))).toContain('Free')
    expect(text(button(app, 'Neon, Star'))).toContain('$9.99')
    expect(text(button(app, 'Rapi, Classic'))).toBe('ClassicRapiClassic')
  })

  it('puts the newest release first, however low it is in the sheet', async () => {
    stack(PRINT, 100)
    const old = Array.from({ length: 30 }, () => ({ nikke: 'Anis' }))
    // Read from the bottom up, so the first row would come last.
    const app = await openShelf(costumes({ nikke: 'Rapi', releaseDate: '2026-12-01' }, ...old))
    await shows(app, 24)
    expect(months(app)).toEqual(['December 2026 · 1', 'January 2026 · 30'])
  })

  it('counts a whole month before all of it is shown', async () => {
    const app = await openAlbum()
    await shows(app, 24)
    expect(months(app)).toEqual(['January 2026 · 60'])
  })

  it('searches by Nikke or costume, and adds up what it shows', async () => {
    const app = await openShelf()
    await field(app, 'Search').setValue(' rapi ')
    expect(text(app)).toContain('2 of 4 shown · $19.99 spent')
    expect(text(app.get('main [aria-live]'))).toBe('2 costumes shown')
    await field(app, 'Search').setValue('sea')
    expect(names(app.get('main'))).toEqual(['Anis, Sea'])
    // A free costume adds nothing, so there is no total.
    expect(text(app)).not.toContain('spent')
    expect(text(app.get('main [aria-live]'))).toBe('1 costume shown')
  })

  it('says when nothing matches, and clears the search', async () => {
    const app = await openShelf()
    await field(app, 'Search').setValue(' zzz ')
    expect(text(app)).toContain('No match for “zzz”.')
    expect(text(app)).toContain('0 of 4 shown')
    expect(text(app.get('main [aria-live]'))).toBe('No match')
    expect(text(app)).not.toContain('End of the album')
    await press(app, 'Clear search')
    expect(field(app, 'Search').element.value).toBe('')
    expect(shown(app)).toBe(4)
  })

  it('says when none is owned', async () => {
    const app = await openShelf(costumes({ owned: false }))
    expect(text(app)).toContain('0 owned')
    expect(text(app)).toContain('No owned costumes yet.')
    expect(text(app)).not.toContain('No match')
  })
})

describe('reading the sheet', () => {
  it('says that a read failed, and tries again', async () => {
    const api = fillSheet(SHELF)
    useSheetsApi(failing(api, 'CostumeDatabase'))
    const app = await openApp('/gacha/costumes')
    expect(text(app)).toContain('Reading the costumes…')
    expect(text(app.get('main [aria-live]'))).toBe('Reading the costumes')
    expect(app.get('main').attributes('aria-busy')).toBe('true')
    await vi.waitFor(() => app.get('[role=alert]'))
    expect(text(app.get('[role=alert]'))).toContain("Couldn't read the costumes.")
    expect(text(app.get('[role=alert]'))).toContain('Google is away.')
    expect(text(app)).not.toContain('No owned costumes yet.')
    expect(() => field(app, 'Search')).toThrow()

    useSheetsApi(api)
    await press(app, 'Try again')
    await says(app, '4 owned')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('keeps the costumes on show when a refresh fails', async () => {
    const app = await openShelf()
    const api = fillSheet(costumes({ nikke: 'Emma' }))
    await readCache.clear()
    useSheetsApi(failing(api, 'CostumeDatabase'))
    await press(app, 'Refresh')
    expect(button(app, 'Reading…').element.disabled).toBe(true)
    await vi.waitFor(() => app.get('[role=alert]'))
    expect(shown(app)).toBe(4)
    expect(() => button(app, 'Try again')).toThrow()

    useSheetsApi(api)
    await press(app, 'Refresh')
    await says(app, '1 owned')
    expect(names(app.get('main'))).toEqual(['Emma, Costume 1'])
  })
})

describe('a print', () => {
  it('turns to its details and back', async () => {
    const app = await openShelf()
    await press(app, 'Rapi, Red Dress')
    expect(viewer(app).element).toHaveProperty('open', true)
    expect(turned(app)).toBe(false)
    expect(front(app).get('img').attributes('src')).toContain('/full/c010_01.webp')
    await front(app).trigger('click')
    expect(turned(app)).toBe(true)
    const details = text(back(app))
    // The space that can't break is a plain one here, so a long name wraps.
    expect(back(app).findAll('p')[1].element.textContent.trim()).toBe('Red Dress')
    for (const words of ['Gold', 'Rapi', 'Released5 November 2026', 'SourceCostume Shop', '$19.99'])
      expect(details).toContain(words)
    await press(viewer(app), 'Art')
    expect(turned(app)).toBe(false)
  })

  it('leaves out the details the sheet does not have', async () => {
    const app = await openShelf()
    await press(app, 'Rapi, Classic')
    expect(text(back(app))).toBe('RapiClassicArt')
    expect(back(app).find('.grade-stamp').exists()).toBe(false)
  })

  it('names a costume without a name as the album does', async () => {
    const app = await openShelf(costumes({ costumeName: '' }))
    await press(app, 'Rapi, costume')
    expect(viewer(app).attributes('aria-label')).toBe('Rapi, costume')
    expect(front(app).attributes('aria-label')).toBe('Rapi, costume. Show details')
  })

  it('moves to its neighbours in the shown order, art side up', async () => {
    const app = await openShelf()
    const at = () => viewer(app).attributes('aria-label')
    await press(app, 'Anis, Sea')
    expect(text(viewer(app))).toContain('1 of 4')
    expect(button(viewer(app), 'Previous costume').element.disabled).toBe(true)
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    expect(at()).toBe('Anis, Sea')

    await front(app).trigger('click')
    await press(viewer(app), 'Next costume')
    expect(at()).toBe('Neon, Star')
    expect(turned(app)).toBe(false)
    await viewer(app).trigger('keydown', { key: 'ArrowRight' })
    await viewer(app).trigger('keydown', { key: 'ArrowRight' })
    expect(at()).toBe('Rapi, Classic')
    expect(text(viewer(app))).toContain('4 of 4')
    expect(button(viewer(app), 'Next costume').element.disabled).toBe(true)
    await press(viewer(app), 'Previous costume')
    expect(at()).toBe('Rapi, Red\u00a0Dress')
  })

  it('moves only through what the search shows, and closes', async () => {
    const app = await openShelf()
    await field(app, 'Search').setValue('rapi')
    await press(app, 'Rapi, Red Dress')
    expect(text(viewer(app))).toContain('1 of 2')
    await press(viewer(app), 'Next costume')
    expect(viewer(app).attributes('aria-label')).toBe('Rapi, Classic')
    await press(viewer(app), 'Close')
    expect(viewer(app).element).toHaveProperty('open', false)
    expect(text(viewer(app))).toBe('')
  })

  it('falls back to the small art, then to the name', async () => {
    const app = await openShelf()
    await press(app, 'Rapi, Red Dress')
    await front(app).get('img').trigger('error')
    expect(front(app).get('img').attributes('src')).toContain('/mi/mi_c010_01_s.webp')
    await front(app).get('img').trigger('error')
    expect(front(app).find('img').exists()).toBe(false)
    expect(back(app).find('img').exists()).toBe(false)
    expect(text(front(app))).toContain('Red Dress')
    // The next one starts with its own art.
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    expect(front(app).get('img').attributes('src')).toContain('/full/c011_02.webp')
    expect(back(app).get('img').attributes('src')).toContain('/mi/mi_c011_02_s.webp')
  })

  it('shows the small art of a costume whose file has another name', async () => {
    const app = await openShelf(costumes({ image: 'character/mi/special.webp' }))
    await press(app, 'Rapi, Costume 1')
    expect(front(app).get('img').attributes('src')).toContain('/mi/special.webp')
  })

  it('shows the name for art that is missing from the album or the sheet', async () => {
    const app = await openShelf()
    const print = button(app, 'Anis, Sea')
    await print.get('img').trigger('error')
    expect(print.find('img').exists()).toBe(false)
    expect(text(print)).toContain('SeaFreeAnisSea')
    await press(app, 'Neon, Star')
    expect(front(app).find('img').exists()).toBe(false)
    expect(text(front(app))).toContain('Star')
  })

  it('brings the figure to the middle of the card once its art loads', async () => {
    const app = await openShelf()
    await press(app, 'Rapi, Red Dress')
    const img = front(app).get<HTMLImageElement>('img')
    const { style } = img.element
    expect(style.height).toBe('100%')

    // Art that can't be measured stays where it is.
    await img.trigger('load')
    expect(style.height).toBe('100%')

    // Half as high as its canvas, and as wide as the card allows: only moved.
    const src = img.attributes('src')!
    serveImage(src, cutOut([8, 8], [0, 0, 8, 4]))
    await img.trigger('load')
    expect(style.height).toBe('100%')
    expect(style.top).toBe('25%')

    // Small: drawn larger, up to 1.3 cards high, with its head near the top edge.
    serveImage(src, cutOut([8, 8], [3, 2, 4, 6]))
    await img.trigger('load')
    expect(style.height).toBe('260%')
    expect(style.top).toBe('-61%')
    expect(style.left).toContain('113.75%')

    // The next art starts where it is, until it loads too.
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    await viewer(app).trigger('keydown', { key: 'ArrowLeft' })
    expect(front(app).get<HTMLImageElement>('img').element.style.height).toBe('100%')
  })
})
