import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import AttrIcon from './AttrIcon.vue'

import { cutOut, serveImage } from '@/testing/images'

// Each address is measured once for the whole file, so every test uses its own.
const box = (src: string, chip = false) => {
  const icon = mount(AttrIcon, { props: { src, alt: 'weapon: AR', chip } })
  return { icon, style: () => icon.get('img').element.style }
}

it('centres the glyph in its box, and smaller on a chip', async () => {
  serveImage('/corner.webp', cutOut([4, 4], [0, 0, 2, 2]))
  const plain = box('/corner.webp')
  expect(plain.icon.get('img').attributes('alt')).toBe('weapon: AR')
  await vi.waitFor(() => expect(plain.style().width).toBe('200.00%'))
  expect(plain.style().left).toBe('0.00%')
  const chip = box('/corner.webp', true)
  await vi.waitFor(() => expect(chip.style().width).toBe('116.00%'))
  expect(chip.style().left).toBe('21.00%')
})

it('leaves an icon it cannot measure as it is, and measures the next one', async () => {
  serveImage('/first.webp', cutOut([4, 4], [0, 0, 2, 2]))
  const { icon, style } = box('/first.webp')
  await vi.waitFor(() => expect(style().width).toBe('200.00%'))
  await icon.setProps({ src: '/gone.webp' })
  await vi.waitFor(() => expect(style().width).toBe(''))
  expect(icon.get('img').attributes('src')).toBe('/gone.webp')
})
