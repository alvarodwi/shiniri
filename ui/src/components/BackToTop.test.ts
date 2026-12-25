import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import BackToTop from './BackToTop.vue'

import { press } from '@/testing/app'
import { scroll } from '@/testing/browser'

it('follows a panel that scrolls on its own, not the page', async () => {
  const panel = document.createElement('div')
  const app = mount(BackToTop, { props: { scroller: null as HTMLElement | null } })
  // The panel is only there once its sheet is mounted.
  await app.setProps({ scroller: panel })

  scroll(700)
  await app.vm.$nextTick()
  expect(app.find('button').exists()).toBe(false)
  scroll(700, panel)
  await app.vm.$nextTick()
  await press(app, 'Top')
  await vi.waitFor(() => expect(panel.scrollTop).toBe(0))
  expect(window.scrollY).toBe(700)
})
