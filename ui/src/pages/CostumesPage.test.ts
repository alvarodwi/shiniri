import { expect, it, vi } from 'vitest'

import { button, field, openApp, press, says, text } from '@/testing/app'
import { scroll, stack } from '@/testing/browser'
import { costumes, fillSheet } from '@/testing/sheet'

type App = Awaited<ReturnType<typeof openApp>>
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
