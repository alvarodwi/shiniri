import { flushPromises, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import ChapterTabs from './ChapterTabs.vue'

import { press, text } from '@/testing/app'

const OPTIONS = [
  { value: 'solo', label: 'Solo' },
  { value: 'rush', label: 'Rush', dirty: true },
  { value: 'union', label: 'Union' },
]

// The page around the tabs: it owns which one is open, and may refuse a pick.
function openTabs(refuse = '') {
  const selected = ref('solo')
  const page = defineComponent(
    () => () =>
      h(ChapterTabs, {
        options: OPTIONS,
        selected: selected.value,
        label: 'Raid',
        id: 'raid',
        onPick: (v: string) => v !== refuse && (selected.value = v),
      }),
  )
  return mount(page, { attachTo: document.body })
}
type Tabs = ReturnType<typeof openTabs>
const open = (tabs: Tabs) => tabs.findAll('[role=tab][aria-selected=true]').map(text)

it('opens a tab by click, and names the panel it shows', async () => {
  const tabs = openTabs()
  expect(open(tabs)).toEqual(['Solo'])
  await press(tabs, 'Union')
  expect(open(tabs)).toEqual(['Union'])
  expect(tabs.get('[aria-selected=true]').attributes('aria-controls')).toBe('raid-panel-union')
  expect(tabs.findAll('[aria-controls]')).toHaveLength(1)
})

it('says which tab has unsaved input', async () => {
  const tabs = openTabs()
  await press(tabs, 'Rush (unsaved)')
  expect(open(tabs)).toEqual(['Rush • (unsaved)'])
})

it('steps with the arrows, round the ends, and jumps with Home and End', async () => {
  const tabs = openTabs()
  const steps = [
    ['ArrowRight', 'rush'],
    ['ArrowRight', 'union'],
    ['ArrowRight', 'solo'],
    ['ArrowLeft', 'union'],
    ['Home', 'solo'],
    ['End', 'union'],
  ]
  for (const [key, tab] of steps) {
    await tabs.get('[aria-selected=true]').trigger('keydown', { key })
    await flushPromises()
    expect(tabs.get('[aria-selected=true]').attributes('id')).toBe(`raid-tab-${tab}`)
    expect(document.activeElement?.id).toBe(`raid-tab-${tab}`)
    // Tab moves on to the page, not through the other tabs.
    expect(tabs.findAll('[tabindex="0"]').map((t) => t.attributes('id'))).toEqual([
      `raid-tab-${tab}`,
    ])
  }
  await tabs.get('[aria-selected=true]').trigger('keydown', { key: 'a' })
  expect(open(tabs)).toEqual(['Union'])
})

it('keeps the focus on the open tab when the page refuses another', async () => {
  const tabs = openTabs('rush')
  const solo = tabs.get<HTMLElement>('#raid-tab-solo')
  solo.element.focus()
  await solo.trigger('keydown', { key: 'ArrowRight' })
  await flushPromises()
  expect(open(tabs)).toEqual(['Solo'])
  expect(document.activeElement).toBe(solo.element)
})
