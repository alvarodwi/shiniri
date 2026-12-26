import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import BreakdownFold from './BreakdownFold.vue'

import { button, press, text } from '@/testing/app'

const lines = (name: string, n: number) => Array.from({ length: n }, (_, i) => `${name} ${i + 1}`)
const show = (tied: string[], rows: string[]) =>
  mount(BreakdownFold, { props: { breakdown: { tied, rows } } })
const counts = (fold: ReturnType<typeof show>) =>
  fold.findAll('section').map((s) => [text(s.get('h4')), s.findAll('li').length])

it('is not there with nothing to show', () => {
  expect(show([], []).find('*').exists()).toBe(false)
})

it('shows all of one part, and leaves the other at ten', async () => {
  const fold = show(lines('Boss', 11), lines('Run', 12))
  await press(fold, 'Show the rows ✏️')
  expect(counts(fold)).toEqual([
    ['Tied (11)', 10],
    ['Rows (12)', 10],
  ])
  await press(fold, 'Show all 12')
  expect(counts(fold)).toEqual([
    ['Tied (11)', 10],
    ['Rows (12)', 12],
  ])
  await press(fold, 'Show all 11')
  expect(counts(fold)).toEqual([
    ['Tied (11)', 11],
    ['Rows (12)', 12],
  ])
})

it('offers no more when ten is all', async () => {
  const fold = show([], lines('Run', 10))
  await press(fold, 'Show the rows ✏️')
  expect(counts(fold)).toEqual([['Rows (10)', 10]])
  expect(() => button(fold, 'Show all 10')).toThrow()
})
