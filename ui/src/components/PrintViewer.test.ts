import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'

import PrintViewer from './PrintViewer.vue'

function open() {
  const viewer = mount(PrintViewer, {
    props: { label: 'Costume' },
    slots: { default: '<div class="viewer-keep"><p>The print</p></div><p id="beside">Beside</p>' },
    attachTo: document.body,
  })
  viewer.vm.open()
  return { viewer, dialog: viewer.get('dialog') }
}

it('closes on a tap beside the print, not on it', async () => {
  const { viewer, dialog } = open()
  expect(dialog.element.open).toBe(true)
  expect(dialog.attributes('aria-label')).toBe('Costume')
  await viewer.get('.viewer-keep p').trigger('click')
  expect(dialog.element.open).toBe(true)
  await viewer.get('#beside').trigger('click')
  expect(dialog.element.open).toBe(false)
  expect(viewer.emitted('close')).toHaveLength(1)
})

it('steps with the arrow keys', async () => {
  const { viewer, dialog } = open()
  await dialog.trigger('keydown', { key: 'ArrowRight' })
  await dialog.trigger('keydown', { key: 'ArrowLeft' })
  expect(viewer.emitted('step')).toEqual([[1], [-1]])
})

it('steps with a swipe, but not with a short one', async () => {
  const { viewer, dialog } = open()
  const swipe = async (from: number, to: number) => {
    await dialog.trigger('touchstart', { touches: [{ clientX: from }] })
    await dialog.trigger('touchend', { changedTouches: [{ clientX: to }] })
  }
  await swipe(200, 150)
  expect(viewer.emitted('step')).toBeUndefined()
  await swipe(200, 100)
  await swipe(100, 200)
  expect(viewer.emitted('step')).toEqual([[1], [-1]])
})
