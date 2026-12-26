import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { button, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { comeBack } from '@/testing/browser'
import { asked, refuse, serve } from '@/testing/server'

const TODAY = '2026-12-20'
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) }))
afterEach(() => void vi.useRealTimers())

const banner = (name: string, start: string, end: string, resourceId = '10') => ({
  kind: 'nikke',
  resourceId,
  name,
  start,
  end,
})
const RAPI = banner('Rapi', '2026-12-10', '2026-12-30', '10')
const ANIS = banner('Anis', '2026-12-10', '2026-12-30', '11')
const NEON = banner('Neon', '2026-12-31', '2027-01-14', '12')

async function openBanners(...banners: ReturnType<typeof banner>[]) {
  serve('/banners.json', banners)
  const app = await openApp('/gacha/banners')
  await vi.waitFor(() => expect(button(app, 'Refresh').element.disabled).toBe(false))
  return app
}
/** One of the two parts of the bill, found by its heading. */
function part(app: App, title: string) {
  const found = app.findAll('section').find((s) => {
    const heading = document.getElementById(s.attributes('aria-labelledby')!)
    return heading?.textContent.includes(title)
  })
  if (!found) throw new Error(`No part "${title}"`)
  return found
}
const lines = (app: App, title: string) => part(app, title).findAll('li').map(text)

it('lists the live banners with their last day and the next ones with their first', async () => {
  const app = await openBanners(NEON, RAPI, banner('Gone', '2026-11-01', '2026-12-19'))
  const [live, ...others] = lines(app, 'Now showing')
  expect(others).toEqual([])
  expect(part(app, 'Now showing').get('time').attributes('datetime')).toBe('2026-12-30')
  expect(part(app, 'Coming soon').get('time').attributes('datetime')).toBe('2026-12-31')
  expect(live).toMatch(/Rapi.*until Dec 30.*ends in 10 days$/)
  const [next, ...more] = lines(app, 'Coming soon')
  expect(more).toEqual([])
  expect(next).toMatch(/Neon.*from Dec 31.*starts in 11 days · until Jan 14$/)
  expect(text(app)).not.toContain('Gone')
  expect(text(app)).not.toContain('to be announced')
  expect(text(app)).not.toContain('the calendar updates on patch day')
})

it('counts the first and the last day of a banner as live', async () => {
  const app = await openBanners(
    banner('Rapi', TODAY, '2026-12-21'),
    banner('Anis', '2026-12-01', TODAY),
    banner('Neon', '2026-12-21', '2026-12-31'),
  )
  const [anis, rapi, ...others] = lines(app, 'Now showing')
  expect(others).toEqual([])
  expect(anis).toMatch(/Anis.*last day today$/)
  expect(rapi).toMatch(/Rapi.*ends tomorrow$/)
  expect(lines(app, 'Coming soon')).toEqual([expect.stringMatching(/Neon.*starts tomorrow/)])
})

it('numbers the acts on from the live banners to the next ones', async () => {
  const later = ['Ade', 'Bay', 'Cocoa', 'Drake', 'Emma', 'Frima', 'Guilty', 'Helm'].map((name, i) =>
    banner(name, `2027-01-0${i + 1}`, '2027-02-01', String(20 + i)),
  )
  const app = await openBanners(RAPI, ANIS, ...later)
  // Each line starts with its act, since every portrait is there.
  const acts = [...lines(app, 'Now showing'), ...lines(app, 'Coming soon')].map(
    (line) => /^[IVX]+/.exec(line)?.[0],
  )
  // Anis comes before Rapi, by name.
  expect(lines(app, 'Now showing')[0]).toContain('Anis')
  expect(acts).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'])
})

it.each([
  [1, 'Dec 10 → Dec 30'],
  [2, 'Dec 10 → Dec 30, both'],
  [3, 'Dec 10 → Dec 30, all three'],
  [6, 'Dec 10 → Dec 30, all 6'],
])('names the dates that %i live banners share once', async (count, dates) => {
  const live = Array.from({ length: count }, (_, i) =>
    banner(`Nikke ${i}`, RAPI.start, RAPI.end, String(10 + i)),
  )
  const app = await openBanners(...live)
  expect(text(part(app, 'Now showing').get('p'))).toBe(dates)
})

it.each([
  ['start', banner('Anis', '2026-12-11', RAPI.end)],
  ['end', banner('Anis', RAPI.start, '2026-12-29')],
])('names no shared dates when one has another %s', async (_, other) => {
  const app = await openBanners(RAPI, other)
  expect(lines(app, 'Now showing')).toHaveLength(2)
  expect(text(app)).not.toContain('→')
})

it('leaves the next act blank when none is announced', async () => {
  const app = await openBanners(RAPI)
  expect(text(part(app, 'Coming soon'))).toMatch(/II.*to be announced/)
  expect(text(app)).toContain('the calendar updates on patch day')
})

it('shows what comes next while nothing is live', async () => {
  const app = await openBanners(NEON)
  expect(text(part(app, 'Now showing'))).toContain('nothing running right now')
  expect(lines(app, 'Coming soon')[0]).toMatch(/Neon.*from Dec 31.*· until Jan 14$/)
})

it('says so in both parts when there are no banners, and reads them again', async () => {
  const app = await openApp('/gacha/banners')
  expect(button(app, 'Reading…').element.disabled).toBe(true)
  expect(app.get('main').attributes('aria-busy')).toBe('true')
  await vi.waitFor(() => button(app, 'Refresh'))
  expect(app.get('main').attributes('aria-busy')).toBe('false')
  expect(text(part(app, 'Now showing'))).toContain('nothing running right now')
  expect(text(part(app, 'Coming soon'))).toContain('to be announced')

  serve('/banners.json', [RAPI])
  await press(app, 'Refresh')
  await says(app, 'ends in 10 days')
  expect(asked('/banners.json')).toBe(2)
})

it('says that it reads, and that a read failed, instead of guessing', async () => {
  refuse('/banners.json', 404)
  const app = await openApp('/gacha/banners')
  expect(text(app)).toContain('Reading the banners…')
  expect(text(app)).not.toContain('nothing running right now')
  await says(app, "Couldn't read the banners.")
  expect(text(app)).not.toContain('nothing running right now')
  expect(text(app)).not.toContain('to be announced')

  serve('/banners.json', [RAPI])
  await press(app, 'Try again')
  await says(app, 'ends in 10 days')
  expect(app.find('main [role=alert]').exists()).toBe(false)

  // The banners on show outlive a refresh that fails.
  refuse('/banners.json', 500)
  await press(app, 'Refresh')
  await says(app, "Couldn't read the banners.")
  expect(text(app)).toContain('ends in 10 days')
})

it('counts from the new day when it stays open past the reset', async () => {
  const app = await openBanners(RAPI)
  vi.setSystemTime(new Date('2026-12-21T12:00:00Z'))
  await comeBack()
  expect(text(app)).toContain('ends in 9 days')
})

it('shows an initial for a portrait that is missing or has no number', async () => {
  const app = await openBanners(RAPI, ANIS, banner('Zoe', '2026-12-31', '2027-01-14', 'soon'))
  const [anis, rapi, zoe] = app.findAll('section li')
  expect(rapi.get('img').attributes('src')).toContain('/c010.webp')
  expect(zoe.find('img').exists()).toBe(false)
  expect(text(zoe)).toMatch(/^Z/)
  await rapi.get('img').trigger('error')
  expect(rapi.find('img').exists()).toBe(false)
  expect(text(rapi)).toMatch(/^R/)
  expect(anis.find('img').exists()).toBe(true)
})
