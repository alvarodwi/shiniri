import { DOMWrapper, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import NikkePicker from './NikkePicker.vue'

import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { button, press, text } from '@/testing/app'

const nikke = (name: string, resourceId: string): Nikke => ({
  nameCode: name,
  name,
  rarity: 'SSR',
  manufacturer: 'ELYSION',
  class: 'Attacker',
  burst: 'Step3',
  element: 'Fire',
  weapon: 'AR',
  resourceId,
  releaseDate: '2022-11-04',
  limited: false,
  overspec: false,
})
const NIKKES = [nikke('Rapi', '10'), nikke('Anis', '11')]

/** A picker that keeps what it is told, as a form does. */
function open(props: Partial<InstanceType<typeof NikkePicker>['$props']> = {}) {
  const picker = mount(NikkePicker, {
    props: {
      nikkes: NIKKES,
      modelValue: [],
      ...props,
      'onUpdate:modelValue': (modelValue: string[]) => picker.setProps({ modelValue }),
    },
    attachTo: document.body,
  })
  return picker
}
const dialog = () => new DOMWrapper(document.querySelector('[role=dialog]'))

it('adds the same Nikke twice, and takes off the one that is tapped', async () => {
  const picker = open({ pinned: 'Anis' })
  await press(picker, 'Add Anis')
  await press(picker, 'Pick Nikke')
  await press(dialog(), 'Rapi')
  await press(dialog(), '1Anis')
  expect(picker.props('modelValue')).toEqual(['Anis', 'Rapi', 'Anis'])
  await press(dialog(), 'Done (3)')
  expect(dialog().exists()).toBe(false)

  await picker.findAll('li button')[2].trigger('click')
  expect(picker.props('modelValue')).toEqual(['Anis', 'Rapi'])
})

it('clears all picks, and takes one off, from the sheet', async () => {
  const picker = open({ modelValue: ['Rapi', 'Anis', 'Rapi'] })
  await press(picker, 'Pick Nikke')
  await press(dialog(), 'Remove Anis')
  expect(picker.props('modelValue')).toEqual(['Rapi', 'Rapi'])
  await press(dialog(), 'Clear all')
  expect(picker.props('modelValue')).toEqual([])
  expect(picker.find('ul').exists()).toBe(false)
})

it('replaces a single pick, and offers the pinned Nikke only while it is not the pick', async () => {
  const picker = open({ single: true, pinned: 'Rapi', modelValue: ['Anis'] })
  await press(picker, 'Add Rapi')
  expect(picker.props('modelValue')).toEqual(['Rapi'])
  expect(() => button(picker, 'Add Rapi')).toThrow()
  await press(picker, 'Change Nikke')
  await press(dialog(), 'Anis')
  expect(picker.props('modelValue')).toEqual(['Anis'])
  await press(picker, 'Remove Anis')
  expect(button(picker, 'Pick Nikke').exists()).toBe(true)
})

it('shows a letter in place of a portrait that is missing or unknown', async () => {
  const picker = open({ pinned: 'Rapi', modelValue: ['Rapi', 'Gone'] })
  const print = (name: string) => button(picker, name)
  expect(print('Remove Rapi').get('img').attributes('src')).toContain('/c010.webp')
  expect(text(print('Remove Gone'))).toBe('GGone')

  await print('Remove Rapi').get('img').trigger('error')
  expect(text(print('Remove Rapi'))).toBe('RRapi')
  expect(print('Add Rapi').find('img').exists()).toBe(false)

  const pinned = open({ pinned: 'Anis' })
  await button(pinned, 'Add Anis').get('img').trigger('error')
  expect(text(button(pinned, 'Add Anis'))).toMatch(/^A\W+Anis$/)
  expect(button(pinned, 'Add Anis').find('img').exists()).toBe(false)
})
