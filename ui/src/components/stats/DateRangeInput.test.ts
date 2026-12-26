import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import DateRangeInput from './DateRangeInput.vue'

import { button, field, group, press, text } from '@/testing/app'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T05:00:00Z') })
})
afterEach(() => void vi.useRealTimers())

const QUICK = ['this week', 'last week', 'this month', 'last month']
const show = (value?: string, options = ['any period', ...QUICK, 'in 2025', 'in 2026']) =>
  mount(DateRangeInput, { props: { options, value }, attachTo: document.body })
type Panel = ReturnType<typeof show>
const dates = (panel: Panel) => ['From', 'To'].map((name) => field(panel, name).element.value)
const type = async (panel: Panel, from: string, to: string) => {
  await field(panel, 'From').setValue(from)
  await field(panel, 'To').setValue(to)
}
const usable = (panel: Panel) => !button(panel, 'Use these dates').element.disabled

it('offers any period, the presets and the years, with the chosen one marked', async () => {
  const panel = show('in 2025')
  const names = (label: string) => group(panel, label).findAll('button').map(text)
  expect(names('Period')).toEqual(['any period'])
  expect(names('Quick')).toEqual(QUICK)
  expect(names('Years')).toEqual(['in 2025', 'in 2026'])
  expect(panel.findAll('[aria-pressed=true]').map(text)).toEqual(['in 2025'])
  for (const name of ['any period', 'last week', 'in 2026']) await press(panel, name)
  expect(panel.emitted('pick')).toEqual([['any period'], ['last week'], ['in 2026']])
})

it('leaves out what the fact does not offer', () => {
  const panel = show(undefined, ['any period'])
  expect(panel.findAll('[role=group]')).toHaveLength(1)
  expect(panel.text()).not.toMatch(/Quick|Years/)
  expect(panel.find('[aria-pressed=true]').exists()).toBe(false)
})

it.each([
  [undefined, ['', '2026-12-20']],
  ['any period', ['', '2026-12-20']],
  ['in 2025', ['2025-01-01', '2025-12-31']],
  ['this month', ['2026-12-01', '2026-12-20']],
  ['2026-11-01..2026-11-30', ['2026-11-01', '2026-11-30']],
])('starts the dates at those of %s', (value, expected) => {
  const panel = show(value)
  expect(dates(panel)).toEqual(expected)
  for (const name of ['From', 'To']) expect(field(panel, name).element.max).toBe('2026-12-20')
})

it.each([
  ['no first day', '', '2026-12-01'],
  ['no last day', '2026-12-01', ''],
  ['the last day first', '2026-12-02', '2026-12-01'],
  ['a first day still to come', '2026-12-21', '2026-12-22'],
])('refuses %s', async (_, from, to) => {
  const panel = show()
  await type(panel, from, to)
  expect(usable(panel)).toBe(false)
  // The button is off, and the form refuses on its own too.
  await panel.get('form').trigger('submit')
  expect(panel.emitted('pick')).toBeUndefined()
})

it.each([
  ['one day', '2026-12-01', '2026-12-01', '2026-12-01..2026-12-01'],
  ['a range up to today', '2026-12-01', '2026-12-20', '2026-12-01..'],
  ['a range past today', '2026-12-20', '2026-12-31', '2026-12-20..'],
])('takes %s', async (_, from, to, range) => {
  const panel = show()
  await type(panel, from, to)
  expect(usable(panel)).toBe(true)
  await panel.get('form').trigger('submit')
  expect(panel.emitted('pick')).toEqual([[range]])
})
