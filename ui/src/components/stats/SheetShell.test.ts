import { DOMWrapper, mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import SheetShell from './SheetShell.vue'

import { button } from '@/testing/app'
import { scroll } from '@/testing/browser'

it('goes by its title without a name, and offers the way back up a long list', async () => {
  const shell = mount(SheetShell, { props: { title: 'Category' }, attachTo: document.body })
  const sheet = new DOMWrapper(document.body).get('[role=dialog]')
  expect(sheet.attributes('aria-label')).toBe('Category')
  expect(() => button(sheet, 'Top')).toThrow()
  scroll(5000, sheet.get<HTMLElement>('.overflow-y-auto').element)
  await shell.vm.$nextTick()
  expect(button(sheet, 'Top').exists()).toBe(true)
})
