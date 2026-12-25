import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import NikkeFilters from './NikkeFilters.vue'

import { noFilters } from '@/services/nikke/nikkeDatabase'
import type { Filters, Nikke } from '@/services/nikke/nikkeDatabase'
import { button, group, press } from '@/testing/app'

const nikke = (name: string, more: Partial<Nikke> = {}): Nikke => ({
  nameCode: name,
  name,
  rarity: 'SSR',
  manufacturer: 'ELYSION',
  class: 'Attacker',
  burst: 'Step3',
  element: 'Fire',
  weapon: 'AR',
  resourceId: '10',
  releaseDate: '2022-11-04',
  limited: false,
  overspec: false,
  ...more,
})

/** The panel with a parent that keeps what it is told. */
function show(props: Partial<InstanceType<typeof NikkeFilters>['$props']> = {}) {
  const panel = mount(NikkeFilters, {
    props: {
      nikkes: [nikke('Rapi'), nikke('Anis', { element: 'Water', weapon: 'RL' })],
      scroller: null,
      query: '',
      filters: noFilters(),
      ...props,
      'onUpdate:query': (query: string) => panel.setProps({ query }),
      'onUpdate:filters': (filters: Filters) => panel.setProps({ filters }),
    },
    attachTo: document.body,
  })
  return panel
}
const pressed = (e: { attributes: (name: string) => string | undefined }) =>
  e.attributes('aria-pressed')

it('opens and folds the panel, and brings the top of its list back into view', async () => {
  const scroller = document.createElement('div')
  const scrollTo = vi.spyOn(scroller, 'scrollTo')
  const panel = show({ scroller })
  expect(panel.find('[role=group]').exists()).toBe(false)
  await press(panel, 'Filters')
  expect(button(panel, 'Filters').attributes('aria-expanded')).toBe('true')
  expect(group(panel, 'Filters').exists()).toBe(true)
  expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0 })
  await press(panel, 'Filters')
  expect(panel.find('[role=group]').exists()).toBe(false)
  expect(scrollTo).toHaveBeenCalledOnce()
})

it('adds up picks, takes one off again and clears them all', async () => {
  const panel = show()
  await press(panel, 'Filters')
  await press(group(panel, 'Element'), 'Fire')
  await press(group(panel, 'Element'), 'Water')
  await press(group(panel, 'Burst'), 'III')
  expect(panel.props('filters')).toEqual({
    ...noFilters(),
    element: ['fire', 'water'],
    burst: ['step3'],
  })
  expect(button(panel, 'Filters3').exists()).toBe(true)

  await press(group(panel, 'Element'), 'Fire')
  expect(panel.props('filters').element).toEqual(['water'])
  expect(pressed(button(group(panel, 'Element'), 'Fire'))).toBe('false')
  expect(pressed(button(group(panel, 'Element'), 'Water'))).toBe('true')

  await press(panel, 'Clear filters')
  expect(panel.props('filters')).toEqual(noFilters())
  expect(() => button(panel, 'Clear filters')).toThrow()
})

it('offers rarity and the two toggles only when asked to', async () => {
  const picker = show()
  await press(picker, 'Filters')
  expect(() => group(picker, 'Rarity')).toThrow()
  expect(() => group(picker, 'Only')).toThrow()

  const page = show({ extra: true })
  await press(page, 'Filters')
  await press(group(page, 'Rarity'), 'SSR')
  await press(group(page, 'Only'), 'Limited')
  await press(group(page, 'Only'), 'Overspec')
  await press(group(page, 'Only'), 'Limited')
  expect(page.props('filters')).toEqual({ ...noFilters(), rarity: ['ssr'], overspec: true })
  expect(pressed(button(group(page, 'Only'), 'Overspec'))).toBe('true')
  expect(button(page, 'Filters2').exists()).toBe(true)
})

it('offers a value that only the sheet knows', async () => {
  const panel = show({ nikkes: [nikke('Rapi', { weapon: 'Bow' })] })
  await press(panel, 'Filters')
  await press(group(panel, 'Weapon'), 'BOW')
  expect(panel.props('filters').weapon).toEqual(['bow'])
})

it('passes on what is typed, and Enter', async () => {
  const panel = show()
  const search = panel.get('input')
  expect(search.attributes('aria-label')).toBe('Search Nikke')
  await search.setValue('rap')
  expect(panel.props('query')).toBe('rap')
  await search.trigger('keydown', { key: 'Enter' })
  expect(panel.emitted('enter')).toHaveLength(1)
})
