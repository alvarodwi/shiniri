import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import SearchList from './SearchList.vue'

import { press, text } from '@/testing/app'

const names = (n: number) => Array.from({ length: n }, (_, i) => `Boss ${i + 1}`)
const show = (props: Partial<InstanceType<typeof SearchList>['$props']> = {}) =>
  mount(SearchList, {
    props: { options: ['any boss', ...names(12)], label: 'Boss', ...props },
    attachTo: document.body,
  })
type List = ReturnType<typeof show>
const lines = (list: List) => list.findAll('[role=group]').map((g) => g.findAll('button').map(text))

it('has a search box only when the list is long', () => {
  expect(
    show({ options: names(12) })
      .find('input')
      .exists(),
  ).toBe(false)
  const search = show({ options: names(13) }).get('input')
  expect(search.attributes('aria-label')).toBe('Search Boss')
  expect(search.attributes('placeholder')).toBe('Search 13 Boss')
})

it('puts "any" on a line of its own, when asked to', () => {
  expect(lines(show({ options: ['Kraken', 'any boss'], pinAny: true }))).toEqual([
    ['any boss'],
    ['Kraken'],
  ])
  expect(lines(show({ options: ['any boss'], pinAny: true }))).toEqual([['any boss']])
  expect(lines(show({ options: ['Kraken', 'any boss'] }))).toEqual([['Kraken', 'any boss']])
})

it('marks the choice, and passes on a tap on either line', async () => {
  const list = show({ pinAny: true, selected: 'Boss 2' })
  expect(list.findAll('[aria-pressed=true]').map(text)).toEqual(['Boss 2'])
  await press(list, 'any boss')
  await press(list, 'Boss 3')
  expect(list.emitted('pick')).toEqual([['any boss'], ['Boss 3']])
})

it('finds by any part of a name, whatever the case', async () => {
  const list = show({ pinAny: true })
  await list.get('input').setValue(' bOSS 1 ')
  expect(lines(list)).toEqual([['Boss 1', 'Boss 10', 'Boss 11', 'Boss 12']])
  await list.get('input').setValue('any')
  expect(lines(list)).toEqual([['any boss']])
  await list.get('input').setValue('Kraken')
  expect(lines(list)).toEqual([])
  expect(text(list)).toBe('No match.')
})

it('picks the first match with Enter, but only of a search', async () => {
  const list = show()
  const enter = (more = {}) => list.get('input').trigger('keydown', { key: 'Enter', ...more })
  await enter()
  await list.get('input').setValue('Kraken')
  await enter()
  await list.get('input').setValue('boss 1')
  await enter({ isComposing: true })
  expect(list.emitted('pick')).toBeUndefined()
  await enter()
  expect(list.emitted('pick')).toEqual([['Boss 1']])
})

it('keeps Escape to itself while there is a search to clear', async () => {
  const closed = vi.fn()
  document.body.addEventListener('keydown', closed)
  const list = show()
  await list.get('input').setValue('boss')
  await list.get('input').trigger('keydown', { key: 'Escape' })
  expect(closed).not.toHaveBeenCalled()
  await list.get('input').setValue('')
  await list.get('input').trigger('keydown', { key: 'Escape' })
  expect(closed).toHaveBeenCalledOnce()
  document.body.removeEventListener('keydown', closed)
})
