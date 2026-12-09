// The box a cut-out figure really covers, as fractions of its canvas (the prints are cut-outs on
// same-size canvases, with the figure at different heights and sides). Reads pixels, so the image
// must be same-origin; null when the canvas is blocked or the image is empty.
export type Bounds = { left: number; top: number; right: number; bottom: number }

export function artBounds(img: HTMLImageElement): Bounds | null {
  const size = 256
  const g = Object.assign(document.createElement('canvas'), {
    width: size,
    height: size,
  }).getContext('2d', { willReadFrequently: true })
  if (!g) return null
  try {
    g.drawImage(img, 0, 0, size, size)
    const px = g.getImageData(0, 0, size, size).data
    let left = size
    let top = size
    let right = -1
    let bottom = -1
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (px[(y * size + x) * 4 + 3]! > 20) {
          top = Math.min(top, y)
          bottom = y
          left = Math.min(left, x)
          right = Math.max(right, x)
        }
      }
    }
    if (bottom < 0) return null
    return {
      left: left / size,
      top: top / size,
      right: (right + 1) / size,
      bottom: (bottom + 1) / size,
    }
  } catch {
    return null // a tainted canvas: the caller keeps its default placement
  }
}
