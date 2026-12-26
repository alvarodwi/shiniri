import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import NikkeSheet from './NikkeSheet.vue'

import { button, group, press, text } from '@/testing/app'
import { scroll } from '@/testing/browser'
import { nikke } from '@/testing/nikkes'

const NIKKES = [
  nikke('Rapi', { resourceId: '10' }),
  nikke('Anis', { resourceId: '11', element: 'Water' }),
  nikke('Neon', { resourceId: '12' }),
]

const open = (props: Partial<InstanceType<typeof NikkeSheet>['$props']> = {}) =>
  mount(NikkeSheet, {
    props: { nikkes: NIKKES, picked: [], ...props },
    attachTo: document.body,
  })
type Sheet = ReturnType<typeof open>

const count = (sheet: Sheet) => text(sheet.get('[role=status]'))
const portraits = (sheet: Sheet) => sheet.findAll('li button[aria-pressed]').map(text)
const search = (sheet: Sheet) => sheet.get('input[type=search]')

it('searches by name, and says when no Nikke matches', async () => {
  const sheet = open()
  expect(count(sheet)).toBe('3 of 3')
  await search(sheet).setValue(' AN ')
  expect(portraits(sheet)).toEqual(['Anis'])
  expect(count(sheet)).toBe('1 of 3')
  await search(sheet).setValue('zzz')
  expect(count(sheet)).toBe('0 of 3')
  expect(text(sheet)).toContain('No Nikke matches this combination.')
})

it('filters, and says when the combination leaves none', async () => {
  const sheet = open()
  await press(sheet, 'Filters')
  await press(group(sheet, 'Element'), 'Fire')
  expect(portraits(sheet)).toEqual(['Rapi', 'Neon'])
  await press(group(sheet, 'Weapon'), 'SMG')
  expect(portraits(sheet)).toEqual([])
  expect(text(sheet)).toContain('No Nikke matches this combination.')
  await press(sheet, 'Clear filters')
  expect(portraits(sheet)).toEqual(['Rapi', 'Anis', 'Neon'])
})

it('says when the list itself is empty', () => {
  expect(text(open({ nikkes: [] }))).toContain('No Nikke in the list yet.')
})

it('picks the last name standing on Enter', async () => {
  const sheet = open()
  const enter = (more = {}) => search(sheet).trigger('keydown', { key: 'Enter', ...more })
  await enter()
  await search(sheet).setValue('neon')
  await enter({ isComposing: true })
  expect(sheet.emitted('pick')).toBeUndefined()
  const key = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
  search(sheet).element.dispatchEvent(key)
  // The form behind the sheet must not take the key as its own.
  expect(key.defaultPrevented).toBe(true)
  expect(sheet.emitted('pick')).toEqual([['Neon']])
  expect(sheet.emitted('close')).toBeUndefined()
})

it('keeps open while picking several, and counts them', async () => {
  const sheet = open()
  expect(text(sheet)).toContain('Tap a portrait to add it.')
  expect(button(sheet, 'Clear all').element.disabled).toBe(true)
  await press(sheet, 'Rapi')
  expect(sheet.emitted('pick')).toEqual([['Rapi']])
  expect(sheet.emitted('close')).toBeUndefined()

  await sheet.setProps({ picked: ['Rapi', 'Anis', 'Rapi'] })
  expect(text(sheet.get('h3'))).toBe('Selected (3)')
  expect(portraits(sheet)).toEqual(['2Rapi', '1Anis', 'Neon'])
  expect(button(sheet, '2Rapi').attributes('aria-pressed')).toBe('true')
  await press(sheet, 'Remove Anis')
  expect(sheet.emitted('unpick')).toEqual([[1]])
  await press(sheet, 'Clear all')
  expect(sheet.emitted('clearAll')).toHaveLength(1)
  await press(sheet, 'Done (3)')
  expect(sheet.emitted('close')).toHaveLength(1)
})

it('goes back to the top of its own panel, also when the filters open', async () => {
  const sheet = open()
  await sheet.vm.$nextTick()
  const panel = sheet.get<HTMLElement>('.overflow-y-auto').element
  scroll(700, panel)
  await sheet.vm.$nextTick()
  await press(sheet, 'Top')
  await vi.waitFor(() => expect(panel.scrollTop).toBe(0))
  scroll(700, panel)
  await press(sheet, 'Filters')
  expect(panel.scrollTop).toBe(0)
})

it('closes on the one pick of a single choice', async () => {
  const sheet = open({ single: true, picked: ['Anis'] })
  expect(text(sheet.get('h3'))).toBe('Pick Nikke')
  expect(() => button(sheet, 'Clear all')).toThrow()
  expect(button(sheet, 'Anis').attributes('aria-pressed')).toBe('true')
  await press(sheet, 'Rapi')
  expect(sheet.emitted('pick')).toEqual([['Rapi']])
  expect(sheet.emitted('close')).toHaveLength(1)
})

it('closes on its button, on Escape and on a tap beside it, not on one inside', async () => {
  const sheet = open({ single: true })
  await sheet.get('[role=dialog]').trigger('click')
  expect(sheet.emitted('close')).toBeUndefined()
  await press(sheet, 'Close')
  await sheet.get('[role=dialog]').trigger('keydown', { key: 'Escape' })
  await sheet.trigger('click')
  expect(sheet.emitted('close')).toHaveLength(3)
})

it('takes the focus, holds the page still, and gives both back', () => {
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()
  const sheet = open()
  expect(document.activeElement).toBe(sheet.get('[role=dialog]').element)
  expect(document.documentElement.style.overflow).toBe('hidden')
  sheet.unmount()
  expect(document.activeElement).toBe(opener)
  expect(document.documentElement.style.overflow).toBe('')
  opener.remove()
})

it('shows a letter for a portrait that is missing, in the grid and among the picks', async () => {
  const sheet = open({ picked: ['Rapi', 'Gone'] })
  expect(text(button(sheet, 'Remove Gone'))).toBe('GGone')
  await button(sheet, '1Rapi').get('img').trigger('error')
  expect(text(button(sheet, 'Remove Rapi'))).toBe('RRapi')
  expect(button(sheet, 'R1Rapi').find('img').exists()).toBe(false)
})

it('shows a letter for a pick whose portrait fails before the grid gets to it', async () => {
  const sheet = open({ picked: ['Rapi'] })
  await button(sheet, 'Remove Rapi').get('img').trigger('error')
  expect(text(button(sheet, 'Remove Rapi'))).toBe('RRapi')
})

it('closes on Escape after the pressed button went away with its pick', () => {
  const sheet = open({ picked: ['Rapi'] })
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  expect(sheet.emitted('close')).toHaveLength(1)
})
