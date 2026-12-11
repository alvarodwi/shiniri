import { describe, expect, it } from 'vitest'

import { filterNews, monthsOf, sortNews, tidyNote, yearsOf } from './news'
import type { NewsEntry } from './news'

const e = (id: string, kind: 'patch' | 'dev', date: string, published = date): NewsEntry => ({
  id,
  title: id,
  kind,
  date,
  published: `${published}T00:00:00+00:00`,
})
const all = [
  e('a', 'patch', '2023-03-15', '2023-03-13'),
  e('b', 'patch', '2023-03-15', '2023-03-14'),
  e('c', 'dev', '2022-11-01'),
  e('d', 'patch', '2022-12-08'),
]

describe('news', () => {
  it('sorts by date, then publish time, newest first', () => {
    expect(sortNews(all).map((x) => x.id)).toEqual(['b', 'a', 'd', 'c'])
  })
  it('filters by kind, year and month together', () => {
    expect(filterNews(all, { kind: '', year: '', month: '' })).toHaveLength(4)
    expect(filterNews(all, { kind: 'dev', year: '', month: '' }).map((x) => x.id)).toEqual(['c'])
    expect(filterNews(all, { kind: '', year: '2022', month: '12' }).map((x) => x.id)).toEqual(['d'])
    expect(filterNews(all, { kind: 'dev', year: '2023', month: '' })).toEqual([])
  })
  it('lists only the years and months that have entries of the kind', () => {
    expect(yearsOf(all, '')).toEqual(['2023', '2022'])
    expect(yearsOf(all, 'dev')).toEqual(['2022'])
    expect(monthsOf(all, '', '2022')).toEqual(['11', '12'])
    expect(monthsOf(all, 'patch', '2022')).toEqual(['12'])
  })
  it('tidies a note: no title, no padding, patch sections as headings', () => {
    const md =
      '# Update\n\nHi\n\n\u00a0\n\n1. New Nikkes\n\n1.1 SSR Marian: Queen  \n\n1. A long item that ends in a period.\n'
    expect(tidyNote(md, 'patch')).toBe(
      '\nHi\n\n\n\n#### 1. New Nikkes\n\n##### 1.1 SSR Marian: Queen\n\n1. A long item that ends in a period.\n',
    )
    expect(tidyNote('# T\n1. Gems\n\\* Fine print\n', 'dev')).toBe('1. Gems\n> Fine print\n')
    expect(tidyNote('**E****vent** **Story**\nSome **bold** text\n', 'dev')).toBe(
      '#### Event Story\nSome **bold** text\n',
    )
  })
  it('sets fine print as one block with its circled rules inside it, and anchors long numbered items', () => {
    const md = '\\* Rules:\n\n① First.\n\n② Second.\n\n14.3 Improved the replay feature.\n'
    expect(tidyNote(md, 'patch')).toBe(
      '> Rules:\n>\n> - ① First.\n>\n> - ② Second.\n\n**14.3** Improved the replay feature.\n',
    )
  })
})
