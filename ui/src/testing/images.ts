import type { Pixels } from '@/services/screenshot/pixels'

// Images for a test file: happy-dom decodes and draws none. Importing this lets the files made by `picture` open as
// their pixels. Any other file fails to open, as a broken image does.

const decoded = new WeakMap<Blob, Pixels>()

/** An image file that opens as these pixels. */
export function picture(pixels: Pixels, name = 'screenshot.png'): File {
  const file = new File(['image'], name, { type: 'image/png' })
  decoded.set(file, pixels)
  return file
}

globalThis.createImageBitmap = async (source: ImageBitmapSource) => {
  // Never at once, so a reader's busy state is there to see.
  await new Promise((resolve) => setTimeout(resolve))
  const pixels = decoded.get(source as Blob)
  if (!pixels) throw new DOMException('The source image could not be decoded.', 'InvalidStateError')
  return { ...pixels, close() {} }
}

// Holds the one image last drawn on it, unscaled from the corner, and gives back all of it or nothing.
function context(this: HTMLCanvasElement) {
  let drawn: Pixels | undefined
  return {
    drawImage: (image: ImageBitmap & Pixels) => void (drawn = image),
    getImageData: (x: number, y: number, width: number, height: number) => {
      if (!drawn || x || y || width !== drawn.width || height !== drawn.height)
        throw new Error('The canvas fake can only read back one whole image')
      return { width, height, data: drawn.data }
    },
  }
}
HTMLCanvasElement.prototype.getContext = context as unknown as HTMLCanvasElement['getContext']
