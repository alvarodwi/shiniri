import { afterEach, expect, it, vi } from 'vitest'

import { artBounds } from './artBounds'

import { cutOut, serveImage } from '@/testing/images'

afterEach(() => void vi.restoreAllMocks())

function image(src: string) {
  const img = document.createElement('img')
  img.src = src
  return img
}

it('finds the figure as fractions of its canvas', () => {
  serveImage('/art.webp', cutOut([8, 8], [2, 1, 4, 6]))
  expect(artBounds(image('/art.webp'))).toEqual({
    left: 0.25,
    top: 0.125,
    right: 0.5,
    bottom: 0.75,
  })
})

it('takes a figure that covers the canvas whole', () => {
  serveImage('/art.webp', cutOut([4, 4], [0, 0, 4, 4]))
  expect(artBounds(image('/art.webp'))).toEqual({ left: 0, top: 0, right: 1, bottom: 1 })
})

it('has no bounds for an empty image, a broken one or a blocked canvas', () => {
  serveImage('/empty.webp', cutOut([4, 4], [0, 0, 0, 0]))
  expect(artBounds(image('/empty.webp'))).toBeNull()
  expect(artBounds(image('/broken.webp'))).toBeNull()
  serveImage('/art.webp', cutOut([4, 4], [0, 0, 4, 4]))
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  expect(artBounds(image('/art.webp'))).toBeNull()
})
