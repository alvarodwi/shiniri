import { marked } from 'marked'
import { describe, expect, it, vi } from 'vitest'

import { router } from '@/router'
import type { NewsEntry } from '@/services/news/news'
import { address, button, group, nav, openApp, press, says, text } from '@/testing/app'
import type { App } from '@/testing/app'
import { reduceMotion, scroll } from '@/testing/browser'
import { asked, hold, refuse, serve, serveText } from '@/testing/server'

const entry = (id: string, title: string, kind: NewsEntry['kind'], date: string): NewsEntry => ({
  id,
  title,
  kind,
  date,
  published: `${date}T08:00:00+00:00`,
})
const DECEMBER = 'Update on December 3'
const NOVEMBER = 'Update on November 19'
const DEV = 'A word from the team'
const OLD = 'Update on October 9'
const OLD_DEV = 'Looking back at June'
/** Not in order, as the page sorts them itself. */
const INDEX = [
  entry('old-dev', OLD_DEV, 'dev', '2025-06-01'),
  entry('november', NOVEMBER, 'patch', '2026-11-19'),
  entry('december', DECEMBER, 'patch', '2026-12-03'),
  entry('old', OLD, 'patch', '2025-10-09'),
  entry('dev', DEV, 'dev', '2026-11-01'),
]
const PATCH = `# ${DECEMBER}

1. New Nikke

Rapi joins the squad.

2. Events

2.1 Login Event

Sign in **every day**.

3. Fixes

A door now opens.
`
const DEV_NOTE = '**Hello, Commander**\n\nThanks for playing.\n\n**What is next**\n\nMore doors.\n'

const path = (id: string) => `/news/${id}.md`
function serveNews() {
  serve('/news/index.json', INDEX)
  serveText(path('december'), PATCH)
  serveText(path('november'), 'A quiet week.')
  serveText(path('dev'), DEV_NOTE)
}

async function openList() {
  serveNews()
  const app = await openApp('/info/news')
  await vi.waitFor(() => app.get('section[aria-label=Notes]'))
  return app
}
const titles = (app: App) => app.findAll('main ol li button span:first-child').map(text)
const pressed = (app: App, name: string) =>
  group(app, name).findAll('[aria-pressed=true]').map(text)

const heading = (app: App) => text(app.get('section[aria-label=Note] h3'))
const article = (app: App) => app.get('article')
const openNote = (app: App, title: string) =>
  app
    .findAll('main ol li button')
    .find((b) => text(b).startsWith(title))!
    .trigger('click')
/** Waits for a note to be open with these words in its text. */
const reads = (app: App, words: string) =>
  vi.waitFor(() => expect(text(article(app))).toContain(words))
async function openAt(id: string) {
  const app = await openApp(`/info/news?note=${id}`)
  await vi.waitFor(() => expect(app.get('main').attributes('aria-busy')).toBe('false'))
  return app
}
/** The contents lines under a note. The one without a note to lead to is hidden. */
const neighbours = (app: App) =>
  nav(app, 'Other notes')
    .findAll('button')
    .filter((b) => b.isVisible())
    .map(text)

describe('the list', () => {
  it('shows every note, newest first, with its kind and date', async () => {
    serveNews()
    const app = await openApp('/info/news')
    expect(text(app)).toContain('Reading the news…')
    expect(app.get('main').attributes('aria-busy')).toBe('true')
    await vi.waitFor(() => expect(titles(app)).toEqual([DECEMBER, NOVEMBER, DEV, OLD, OLD_DEV]))
    expect(app.get('main').attributes('aria-busy')).toBe('false')
    expect(app.findAll('main ol li').slice(1, 3).map(text)).toEqual([
      `${NOVEMBER}Patch note · 19 Nov 2026`,
      // A developer note is for a whole month.
      `${DEV}Developer note · November 2026`,
    ])
    expect(text(app)).not.toContain('Reading the news…')
  })

  it('filters by kind, and a second tap takes the filter off', async () => {
    const app = await openList()
    await press(app, 'Developer notes')
    expect(titles(app)).toEqual([DEV, OLD_DEV])
    await press(app, 'Patch notes')
    expect(pressed(app, 'Kind')).toEqual(['Patch notes'])
    expect(titles(app)).toEqual([DECEMBER, NOVEMBER, OLD])
    await press(app, 'Patch notes')
    expect(pressed(app, 'Kind')).toEqual([])
    expect(titles(app)).toHaveLength(5)
  })

  it('filters by year, then by a month that has notes', async () => {
    const app = await openList()
    expect(group(app, 'Year').findAll('button').map(text)).toEqual(['2026', '2025'])
    expect(() => group(app, 'Month')).toThrow()
    await press(app, '2026')
    expect(titles(app)).toEqual([DECEMBER, NOVEMBER, DEV])
    const months = group(app, 'Month').findAll<HTMLButtonElement>('button')
    expect(months).toHaveLength(12)
    expect(months.filter((m) => !m.element.disabled).map(text)).toEqual(['Nov', 'Dec'])

    await press(app, 'Nov')
    expect(titles(app)).toEqual([NOVEMBER, DEV])
    await press(app, 'Developer notes')
    expect(titles(app)).toEqual([DEV])
    await press(app, 'Nov')
    await press(app, 'Developer notes')
    expect(titles(app)).toEqual([DECEMBER, NOVEMBER, DEV])
  })

  it('takes off a month the new year or kind has no notes for', async () => {
    const app = await openList()
    await press(app, '2026')
    await press(app, 'Dec')
    await press(app, 'Developer notes')
    expect(pressed(app, 'Year')).toEqual(['2026'])
    expect(pressed(app, 'Month')).toEqual([])
    expect(titles(app)).toEqual([DEV])

    await press(app, 'Nov')
    await press(app, '2025')
    expect(pressed(app, 'Month')).toEqual([])
    expect(titles(app)).toEqual([OLD_DEV])
    // The month goes with its year.
    await press(app, 'Jun')
    await press(app, '2025')
    expect(() => group(app, 'Month')).toThrow()
    expect(titles(app)).toEqual([DEV, OLD_DEV])
  })

  it('takes off a year the new kind has no notes for', async () => {
    serve('/news/index.json', [...INDEX, entry('first', 'The first note', 'dev', '2022-11-01')])
    const app = await openApp('/info/news')
    await vi.waitFor(() => expect(titles(app)).toHaveLength(6))
    await press(app, '2022')
    expect(titles(app)).toEqual(['The first note'])
    await press(app, 'Patch notes')
    expect(group(app, 'Year').findAll('button').map(text)).toEqual(['2026', '2025'])
    expect(titles(app)).toEqual([DECEMBER, NOVEMBER, OLD])
  })

  it('says when there are no notes', async () => {
    const app = await openApp('/info/news')
    await says(app, 'No notes.')
    expect(() => group(app, 'Year')).toThrow()
  })

  it('says that the list cannot be read, and tries again', async () => {
    refuse('/news/index.json', 503)
    const app = await openApp('/info/news?note=december')
    await vi.waitFor(() => app.get('[role=alert]'))
    expect(text(app.get('[role=alert]'))).toContain("Couldn't read the news.")
    expect(text(app.get('[role=alert]'))).toContain('HTTP 503')
    expect(text(app)).not.toContain('No notes.')
    expect(text(app)).not.toContain('That note is not in the list.')

    serveNews()
    await press(app, 'Try again')
    // On to the note the address asks for.
    await reads(app, 'Rapi joins the squad.')
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(asked(path('december'))).toBe(1)
  })
})

describe('a note', () => {
  it('opens from the list at its top, and gives the list back where it was', async () => {
    const app = await openList()
    await press(app, 'Patch notes')
    scroll(500)
    const release = hold(path('december'))
    await openNote(app, DECEMBER)
    await vi.waitFor(() => expect(address()).toBe('/info/news?note=december'))
    await says(app, 'Reading the note…')
    expect(app.get('main').attributes('aria-busy')).toBe('true')
    expect(heading(app)).toBe(DECEMBER)
    expect(text(app.get('section[aria-label=Note] header'))).toContain('Patch note · 3 Dec 2026')
    expect(app.get('header time').attributes('datetime')).toBe('2026-12-03')
    release()
    await reads(app, 'Rapi joins the squad.')
    expect(window.scrollY).toBe(0)
    expect(text(app)).not.toContain('Reading the note…')
    expect(app.get('main').attributes('aria-busy')).toBe('false')

    await press(app, 'All news')
    await vi.waitFor(() => expect(address()).toBe('/info/news'))
    await vi.waitFor(() => expect(window.scrollY).toBe(500))
    // The filter is still on.
    expect(titles(app)).toEqual([DECEMBER, NOVEMBER, OLD])
    expect(() => button(app, 'All news')).toThrow()
    router.back()
    await reads(app, 'Rapi joins the squad.')
  })

  it('goes back to the list with Back', async () => {
    const app = await openList()
    await openNote(app, DECEMBER)
    await reads(app, 'Rapi joins the squad.')
    router.back()
    await vi.waitFor(() => expect(titles(app)).toHaveLength(5))
    expect(address()).toBe('/info/news')
    expect(app.find('article').exists()).toBe(false)
  })

  it('opens by its address, read once', async () => {
    serveNews()
    const app = await openAt('dev')
    expect(heading(app)).toBe(DEV)
    expect(text(app.get('section[aria-label=Note] header'))).toContain(
      'Developer note · November 2026',
    )
    await reads(app, 'Thanks for playing.')
    expect(asked('/news/index.json')).toBe(1)
    expect(asked(path('dev'))).toBe(1)
  })

  it('sets its text with headings, and leaves out the title the page shows', async () => {
    serveNews()
    const app = await openAt('december')
    await reads(app, 'Rapi joins the squad.')
    expect(article(app).findAll('h4').map(text)).toEqual(['1. New Nikke', '2. Events', '3. Fixes'])
    expect(article(app).findAll('h5').map(text)).toEqual(['2.1 Login Event'])
    expect(text(article(app).get('strong'))).toBe('every day')
    expect(text(article(app))).not.toContain(DECEMBER)
  })

  it('removes HTML that could run a script', async () => {
    serve('/news/index.json', INDEX)
    serveText(
      path('november'),
      [
        'Safe words. <script>window.hacked = 1</script>',
        '<img src="/a.png" alt="A door" onerror="window.hacked = 1">',
        '[A link](javascript:window.hacked=1)',
        '<object data="/a.swf"></object>',
        '<a href="https://example.com" onclick="window.hacked = 1">A site</a>',
      ].join('\n\n'),
    )
    const app = await openAt('november')
    await reads(app, 'Safe words.')
    expect(article(app).find('script, object').exists()).toBe(false)
    expect(article(app).html()).not.toMatch(/hacked|onerror|onclick|javascript:/)
    // What is harmless stays.
    expect(article(app).get('img').attributes('alt')).toBe('A door')
    expect(article(app).get('a[href="https://example.com"]').text()).toBe('A site')
  })

  it('jumps to a section from the table of contents, which closes', async () => {
    serveNews()
    const app = await openAt('december')
    await vi.waitFor(() => app.get('details'))
    const toc = app.get<HTMLDetailsElement>('details')
    expect(text(toc.get('summary'))).toBe('In this note')
    expect(toc.findAll('li').map(text)).toEqual(['1. New Nikke', '2. Events', '3. Fixes'])

    const jumps: [string, ScrollIntoViewOptions, boolean][] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element, to) {
      jumps.push([this.textContent, to as ScrollIntoViewOptions, toc.element.open])
    })
    toc.element.open = true
    await press(toc, '2. Events')
    await vi.waitFor(() => expect(jumps).toHaveLength(1))
    expect(jumps[0]).toEqual(['2. Events', { behavior: 'smooth', block: 'start' }, false])
    reduceMotion()
    await press(toc, '3. Fixes')
    await vi.waitFor(() => expect(jumps).toHaveLength(2))
    expect(jumps[1]).toEqual(['3. Fixes', { behavior: 'auto', block: 'start' }, false])
  })

  it('has no table of contents with fewer than three sections', async () => {
    serveNews()
    const app = await openAt('dev')
    await reads(app, 'Thanks for playing.')
    expect(article(app).findAll('h4')).toHaveLength(2)
    expect(app.find('details').exists()).toBe(false)
  })

  it('leads to the notes beside it, whatever the filter', async () => {
    const app = await openList()
    await press(app, 'Patch notes')
    scroll(200)
    await openNote(app, NOVEMBER)
    await reads(app, 'A quiet week.')
    expect(neighbours(app)).toEqual([
      `Newer${DECEMBER}3 Dec 2026`,
      `Older${DEV}November 2026`,
      'All news',
    ])
    scroll(300)
    await press(app, `Older${DEV}November 2026`)
    await reads(app, 'Thanks for playing.')
    expect(text(article(app))).not.toContain('A quiet week.')
    expect(heading(app)).toBe(DEV)
    expect(address()).toBe('/info/news?note=dev')
    expect(window.scrollY).toBe(0)
    await press(app, `Newer${NOVEMBER}19 Nov 2026`)
    await reads(app, 'A quiet week.')

    await press(nav(app, 'Other notes'), 'All news')
    await vi.waitFor(() => expect(titles(app)).toEqual([DECEMBER, NOVEMBER, OLD]))
    // Where the list was, not the note before.
    await vi.waitFor(() => expect(window.scrollY).toBe(200))
  })

  it('has only one neighbour at either end of the list', async () => {
    serveNews()
    serveText(path('old-dev'), 'June was warm.')
    const app = await openAt('december')
    await reads(app, 'Rapi joins the squad.')
    expect(neighbours(app)).toEqual([`Older${NOVEMBER}19 Nov 2026`, 'All news'])
    await router.push('/info/news?note=old-dev')
    await reads(app, 'June was warm.')
    expect(neighbours(app)).toEqual([`Newer${OLD}9 Oct 2025`, 'All news'])
  })

  it('goes back to its top', async () => {
    serveNews()
    const app = await openAt('december')
    scroll(601)
    await app.vm.$nextTick()
    await press(app, 'Top')
    await vi.waitFor(() => expect(window.scrollY).toBe(0))
  })
})

describe('a note that is not there', () => {
  it('says that it is not in the list, and shows the list', async () => {
    serveNews()
    const app = await openAt('gone')
    expect(text(app.get('[role=alert]'))).toBe('That note is not in the list.')
    expect(titles(app)).toHaveLength(5)
    expect(app.find('article').exists()).toBe(false)
    expect(asked(path('gone'))).toBe(0)
    await openNote(app, NOVEMBER)
    await reads(app, 'A quiet week.')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('says that it cannot be read, and tries again', async () => {
    serveNews()
    refuse(path('december'), 404)
    const app = await openAt('december')
    const alert = app.get('[role=alert]')
    expect(text(alert)).toContain("Couldn't read the note.")
    expect(text(alert)).toContain('HTTP 404')
    expect(heading(app)).toBe(DECEMBER)
    expect(neighbours(app)).toHaveLength(2)

    serveText(path('december'), PATCH)
    await press(app, 'Try again')
    await reads(app, 'Rapi joins the squad.')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it('drops the error when another note is opened', async () => {
    serveNews()
    refuse(path('december'), 500)
    const app = await openAt('december')
    app.get('[role=alert]')
    await press(app, `Older${NOVEMBER}19 Nov 2026`)
    await reads(app, 'A quiet week.')
    expect(app.find('[role=alert]').exists()).toBe(false)
  })

  it.each([
    ['Chrome', 'Failed to fetch dynamically imported module: /assets/marked.js'],
    ['Safari', 'Importing a module script failed.'],
  ])(
    'offers to reload when a new version of the app took its parts away, in %s',
    async (_, words) => {
      serveNews()
      // Stands in for the import of `marked`, which fails with these words.
      vi.spyOn(marked, 'parse').mockImplementation(() => {
        throw new TypeError(words)
      })
      const reload = vi.spyOn(window.location, 'reload').mockImplementation(() => {})
      const app = await openAt('december')
      expect(() => button(app, 'Try again')).toThrow()
      await press(app, 'Reload')
      expect(reload).toHaveBeenCalledOnce()
      expect(asked(path('december'))).toBe(1)
    },
  )
})

describe('a slow note', () => {
  it('does not take the place of the one opened after it', async () => {
    const app = await openList()
    const release = hold(path('december'))
    await openNote(app, DECEMBER)
    await vi.waitFor(() => expect(asked(path('december'))).toBe(1))
    await router.push('/info/news?note=november')
    await reads(app, 'A quiet week.')
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(text(article(app))).toBe('A quiet week.')
  })

  it('does not say that the one opened after it failed', async () => {
    const app = await openList()
    refuse(path('december'), 500)
    const [december, november] = [hold(path('december')), hold(path('november'))]
    await openNote(app, DECEMBER)
    await vi.waitFor(() => expect(asked(path('december'))).toBe(1))
    await router.push('/info/news?note=november')
    await vi.waitFor(() => expect(asked(path('november'))).toBe(1))
    december()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(text(app)).toContain('Reading the note…')
    november()
    await reads(app, 'A quiet week.')
  })

  it('does not fail when it is closed and opened again, and only the first read failed', async () => {
    const app = await openList()
    refuse(path('december'), 500)
    const release = hold(path('december'))
    await openNote(app, DECEMBER)
    await vi.waitFor(() => expect(asked(path('december'))).toBe(1))
    await press(app, 'All news')
    await vi.waitFor(() => expect(titles(app)).toHaveLength(5))
    serveText(path('december'), PATCH)
    await openNote(app, DECEMBER)
    await reads(app, 'Rapi joins the squad.')
    release()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(app.find('[role=alert]').exists()).toBe(false)
    expect(text(article(app))).toContain('Rapi joins the squad.')
  })

  it('takes the text and the links of the one before it away', async () => {
    serveNews()
    const app = await openAt('december')
    await reads(app, 'Rapi joins the squad.')
    const release = hold(path('november'))
    await router.push('/info/news?note=november')
    await says(app, 'Reading the note…')
    expect(text(app)).not.toContain('Rapi joins the squad.')
    expect(() => nav(app, 'Other notes')).toThrow()
    release()
    await reads(app, 'A quiet week.')
  })

  it('leaves the list ready when it is closed before it is read', async () => {
    const app = await openList()
    const release = hold(path('december'))
    await openNote(app, DECEMBER)
    await vi.waitFor(() => expect(asked(path('december'))).toBe(1))
    await press(app, 'All news')
    await vi.waitFor(() => expect(titles(app)).toHaveLength(5))
    expect(app.get('main').attributes('aria-busy')).toBe('false')
    release()
  })
})
