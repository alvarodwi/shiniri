import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'

import { useHeightEase } from './fold'

import { reduceMotion } from '@/testing/browser'

/** A box 100 pixels high for each line in it. */
async function resize(from: number, to: number) {
  const lines = ref(from)
  const Box = defineComponent(() => {
    const box = ref<HTMLElement | null>(null)
    useHeightEase(box, () => lines.value)
    return () =>
      h(
        'div',
        { ref: box },
        Array.from({ length: lines.value }, () => h('p')),
      )
  })
  const { element } = mount(Box, { attachTo: document.body })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.children.length * 100
  })
  const run = {} as Animation
  const animate = vi.fn<Element['animate']>(() => run)
  element.animate = animate
  lines.value = to
  await vi.waitFor(() => expect(element.children).toHaveLength(to))
  await new Promise((resolve) => setTimeout(resolve))
  return { element: element as HTMLElement, animate, run }
}

it('eases from the old height to the new one, clipped until it ends', async () => {
  const { element, animate, run } = await resize(3, 1)
  expect(animate.mock.calls.map(([frames]) => frames)).toEqual([{ height: ['300px', '100px'] }])
  expect(element.style.overflow).toBe('clip')
  run.onfinish!({} as AnimationPlaybackEvent)
  expect(element.style.overflow).toBe('')
})

it('does not ease under reduced motion, or from nothing', async () => {
  expect((await resize(0, 2)).animate).not.toHaveBeenCalled()
  vi.restoreAllMocks()
  reduceMotion()
  expect((await resize(3, 1)).animate).not.toHaveBeenCalled()
})
