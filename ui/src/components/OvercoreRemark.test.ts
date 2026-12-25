import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import OvercoreRemark from './OvercoreRemark.vue'

import { text } from '@/testing/app'

it('puts the Body Labels icon right after its name, and changes no words', () => {
  const line = 'Rapi C8 again. 6000 Body Labels for the trouble.'
  const remark = mount(OvercoreRemark, { props: { text: line } })
  expect(text(remark)).toBe(`Overcore${line}`)
  const icon = remark.get('img')
  expect(icon.attributes('src')).toContain('body_label')
  expect(icon.element.previousSibling?.textContent).toBe('Body Labels')
})

it('has no icon in a line that does not name them', () => {
  const remark = mount(OvercoreRemark, { props: { text: 'You bought Rapi C8.' } })
  expect(remark.find('img').exists()).toBe(false)
})
