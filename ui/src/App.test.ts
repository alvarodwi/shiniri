import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SheetsApiError } from '@/services/google/sheetsApi'
import { sheetsApi, useSheetsApi } from '@/stores/authStore'
import { address, button, link, nav, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { refuse } from '@/testing/server'
import { costumes, fillSheet } from '@/testing/sheet'

// The read cache takes its clock when it loads, so the date is faked before that.
vi.hoisted(() => vi.useFakeTimers({ toFake: ['Date'] }))
beforeEach(() => void vi.setSystemTime('2026-01-10T12:00:00Z'))

const HOUR = 60 * 60 * 1000

/** The links a navigation bar marks as open. */
const open = (app: App, bar: string) => nav(app, bar).findAll('[aria-current]').map(text)

describe('signing in', () => {
  it('opens the page that was asked for', async () => {
    const app = await openApp('/info/data', { signedIn: false })
    expect(text(app)).not.toContain('Nothing cached')
    expect(app.find('nav').exists()).toBe(false)

    await press(app, 'Enter')
    expect(button(app, 'Signing in…').element.disabled).toBe(true)
    await says(app, 'Nothing cached on this device.')
    expect(app.find('nav').exists()).toBe(true)
    expect(address()).toBe('/info/data')
  })

  it('says why it was refused, and lets the user try again', async () => {
    const app = await openApp('/info/data', { signedIn: false })
    refuse('/api/token', 403)
    await press(app, 'Enter')
    await vi.waitFor(() => expect(text(app.get('[role=alert]'))).toBe('Session expired, reload.'))
    expect(app.find('nav').exists()).toBe(false)

    refuse('/api/token', 500)
    await press(app, 'Enter')
    expect(app.find('[role=alert]').exists()).toBe(false)
    await vi.waitFor(() =>
      expect(text(app.get('[role=alert]'))).toBe('Token request failed (500).'),
    )
    expect(button(app, 'Enter').element.disabled).toBe(false)
  })
})

describe('signing out', () => {
  it('ends the Access session, forgets the token and clears the read cache', async () => {
    const leave = vi.spyOn(location, 'assign').mockImplementation(() => {})
    fillSheet(costumes({}))
    const app = await openApp('/gacha/costumes')
    await says(app, '1 owned')
    await link(app, 'Info').trigger('click')
    await vi.waitFor(() => link(app, 'Data'))
    await link(app, 'Data').trigger('click')
    await says(app, 'CostumeDatabase')

    await press(app, 'Sign out')
    await vi.waitFor(() => expect(leave).toHaveBeenCalledWith('/cdn-cgi/access/logout'))
    expect(app.find('nav').exists()).toBe(false)
    app.unmount()

    const next = await openApp('/info/data', { signedIn: false })
    await press(next, 'Enter')
    await says(next, 'Nothing cached on this device.')
  })
})

describe('navigation', () => {
  it('marks the open page in both bars, and follows a tap', async () => {
    const app = await openApp('/info/data')
    expect(open(app, 'Main')).toEqual(['Info'])
    expect(open(app, 'Section')).toEqual(['Data'])

    await link(app, 'Gacha').trigger('click')
    await vi.waitFor(() => expect(address()).toBe('/gacha/pulls'))
    expect(open(app, 'Main')).toEqual(['Gacha'])
    expect(open(app, 'Section')).toEqual(['Pulls'])
  })

  it('marks Report while one of its sections is open', async () => {
    const app = await openApp('/stats/gear')
    expect(open(app, 'Main')).toEqual(['Stats'])
    expect(open(app, 'Section')).toEqual(['Report'])
  })

  it.each([
    ['/', '/journal/anomaly', 'Anomaly'],
    ['/nope/at/all', '/journal/anomaly', 'Anomaly'],
    ['/costumes', '/gacha/costumes', 'Costumes'],
    ['/info', '/info/news', 'News'],
  ])('takes %s to %s', async (from, to, page) => {
    const app = await openApp(from)
    expect(address()).toBe(to)
    expect(open(app, 'Section')).toEqual([page])
    expect(text(app.get('h2'))).toBe(page)
  })

  it.each([
    ['/social', '/gacha/pulls', 'Social'],
    ['/solo-raid', '/journal/raid', 'Solo'],
    ['/level', '/journal/outpost', 'Level'],
  ])('takes %s to its tab on %s', async (from, to, tab) => {
    const app = await openApp(from)
    await vi.waitFor(() => expect(address()).toBe(to))
    expect(text(app.get('[role=tab][aria-selected=true]'))).toContain(tab)
  })
})

describe('theme', () => {
  it('switches, and is remembered on the next visit', async () => {
    const app = await openApp('/info/data')
    const page = document.documentElement
    expect(page.classList.contains('dark')).toBe(false)
    await press(app, 'Switch to dark theme')
    expect(page.classList.contains('dark')).toBe(true)

    vi.resetModules()
    const reloaded = await import('@/utils/theme')
    expect(reloaded.useTheme().theme.value).toBe('dark')

    await press(app, 'Switch to light theme')
    expect(page.classList.contains('dark')).toBe(false)
  })
})

describe("Google's rate limit", () => {
  it('says how old the copy on show is, until another page opens', async () => {
    fillSheet(costumes({ nikke: 'Rapi' }))
    const app = await openApp('/gacha/costumes')
    await says(app, '1 owned')
    expect(text(app)).not.toContain('rate limit')

    vi.setSystemTime(Date.now() + 7 * HOUR)
    const limited = () => Promise.reject(new SheetsApiError('Google rate limit hit.', 429))
    useSheetsApi({ ...sheetsApi, getValues: limited, batchGetValues: limited })
    await press(app, 'Refresh')
    await says(app, "Google's rate limit hit: from cache, 7 h old.")
    expect(text(app)).toContain('1 owned')

    await link(app, 'Info').trigger('click')
    await vi.waitFor(() => expect(address()).toBe('/info/news'))
    await vi.waitFor(() => expect(text(app)).not.toContain('rate limit'))
  })
})
