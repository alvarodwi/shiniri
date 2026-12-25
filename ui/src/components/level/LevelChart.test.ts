import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import LevelChart from './LevelChart.vue'

import type { LevelPoint } from '@/services/level/levelRows'
import { addDays } from '@/services/stats/rules'
import { text } from '@/testing/app'

const draw = (points: LevelPoint[], props: { target?: number | null; date?: string } = {}) =>
  mount(LevelChart, { props: { points, ...props } })
type Chart = ReturnType<typeof draw>

const label = (chart: Chart) => chart.get('svg').attributes('aria-label')
const caption = (chart: Chart) => text(chart.get('figcaption'))

/** A milestone every `apart` days from 1 January 2026. */
const every = (apart: number, count: number): LevelPoint[] =>
  Array.from({ length: count }, (_, i) => ({
    date: addDays('2026-01-01', i * apart),
    level: 100 + i * 5,
  }))

it('draws nothing until two days are logged', () => {
  expect(draw([]).find('figure').exists()).toBe(false)
  expect(draw(every(10, 1), { target: 105, date: '2026-01-11' }).find('figure').exists()).toBe(
    false,
  )
})

it('shows the whole history while it is short, and its pace', () => {
  const chart = draw(every(12, 3))
  expect(caption(chart)).toBe('Level over time≈ 2.4 days a level')
  expect(label(chart)).toBe('Level 100 on 2026-01-01 to 110 on 2026-01-25')
})

it('pencils in the level about to be saved, in place of the pace', async () => {
  const chart = draw(every(10, 3), { target: 115, date: '2026-01-31' })
  expect(caption(chart)).toBe('Level over time')
  expect(label(chart)).toBe('Level 100 on 2026-01-01 to 110 on 2026-01-21, next 115 on 2026-01-31')
  expect(text(chart)).toContain('115?')

  // The same day as the last one still counts, an earlier or a cleared one does not.
  await chart.setProps({ date: '2026-01-21' })
  expect(label(chart)).toContain(', next 115 on 2026-01-21')
  for (const date of ['2026-01-20', '']) {
    await chart.setProps({ date })
    expect(label(chart)).not.toContain('next')
    expect(text(chart)).not.toContain('115?')
    expect(text(chart)).toContain('2026-01-012026-01-21')
  }
  // Without a level the axis still runs to the date.
  await chart.setProps({ date: '2026-01-31', target: null })
  expect(label(chart)).not.toContain('next')
  expect(text(chart)).toContain('2026-01-012026-01-31')
})

it('keeps to the last 90 days of a long history', () => {
  const chart = draw(every(10, 20))
  expect(caption(chart)).toBe('Level, last 90 days≈ 2.0 days a level')
  expect(label(chart)).toBe('Level 150 on 2026-04-11 to 195 on 2026-07-10')
})

it('reaches further back when the last 90 days hold too little', () => {
  const chart = draw(every(30, 8))
  expect(caption(chart)).toBe('Level, last 150 days≈ 6.0 days a level')
  expect(label(chart)).toBe('Level 110 on 2026-03-02 to 135 on 2026-07-30')
})

it('has no pace when the level stood still', () => {
  const chart = draw([
    { date: '2026-01-01', level: 100 },
    { date: '2026-01-11', level: 100 },
  ])
  expect(caption(chart)).toBe('Level over time')
})
