import type { DOMWrapper } from '@vue/test-utils'
import { afterEach } from 'vitest'

import type { Pixels } from '@/services/screenshot/pixels'

// Images for a test file: happy-dom decodes and draws none. Importing this lets the files made by `picture` open as
// their pixels, and the addresses given to `serveImage`. Anything else fails to open, as a broken image does.

const decoded = new WeakMap<Blob, Pixels>()

/** An image file that opens as these pixels. */
export function picture(pixels: Pixels): File {
  const file = new File(['image'], 'screenshot.png', { type: 'image/png' })
  decoded.set(file, pixels)
  return file
}

/** Picks a file in a file input, as the browser's own dialog would. */
export function choose(
  input: Pick<DOMWrapper<HTMLInputElement>, 'element' | 'trigger'>,
  file: File,
) {
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  return input.trigger('change')
}

const served = new Map<string, Pixels>()
afterEach(() => served.clear())

/** Answers an image address with these pixels for the rest of the test. An `<img>` on a page still needs its `load` event. */
export const serveImage = (src: string, pixels: Pixels) => void served.set(src, pixels)

/** A see-through image with one solid box on it, from its left and top edge up to its right and bottom one. */
export function cutOut(
  [width, height]: [number, number],
  [left, top, right, bottom]: [number, number, number, number],
): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) data[(y * width + x) * 4 + 3] = 255
  return { width, height, data }
}

// What `new Image()` makes loads by itself, or fails to.
globalThis.Image = class extends Image {
  override get src() {
    return super.src
  }
  override set src(src: string) {
    super.src = src
    setTimeout(() => {
      const pixels = served.get(src)
      if (pixels)
        for (const [name, value] of [
          ['naturalWidth', pixels.width],
          ['naturalHeight', pixels.height],
        ] as const)
          Object.defineProperty(this, name, { value })
      this.dispatchEvent(new Event(pixels ? 'load' : 'error'))
    })
  }
}

globalThis.createImageBitmap = async (source: ImageBitmapSource) => {
  // Never at once, so a reader's busy state is there to see.
  await new Promise((resolve) => setTimeout(resolve))
  const pixels = decoded.get(source as Blob)
  if (!pixels) throw new DOMException('The source image could not be decoded.', 'InvalidStateError')
  return { ...pixels, close() {} }
}

function scaled(from: Pixels, width: number, height: number): Pixels {
  if (width === from.width && height === from.height) return from
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = Math.floor((y * from.height) / height) * from.width
      const pixel = (at + Math.floor((x * from.width) / width)) * 4
      for (let c = 0; c < 4; c++) data[(y * width + x) * 4 + c] = from.data[pixel + c]
    }
  return { width, height, data }
}

// Holds the one image last drawn on it, from the corner, and gives back all of it or nothing.
function context(this: HTMLCanvasElement) {
  let drawn: Pixels | undefined
  return {
    drawImage: (
      image: HTMLImageElement | (ImageBitmap & Pixels),
      _x: number,
      _y: number,
      width?: number,
      height?: number,
    ) => {
      const pixels =
        image instanceof HTMLImageElement ? served.get(image.getAttribute('src')!) : image
      if (!pixels) throw new DOMException('The image is broken.', 'InvalidStateError')
      drawn = scaled(pixels, width ?? pixels.width, height ?? pixels.height)
    },
    getImageData: (x: number, y: number, width: number, height: number) => {
      if (!drawn || x || y || width !== drawn.width || height !== drawn.height)
        throw new Error('The canvas fake can only read back one whole image')
      return { width, height, data: drawn.data }
    },
  }
}
HTMLCanvasElement.prototype.getContext = context as unknown as HTMLCanvasElement['getContext']
