// Pixel helpers shared by the screenshot readers (docs/decisions/0026). Pure: RGBA in, so tests
// run without a DOM.

export type Pixels = { width: number; height: number; data: ArrayLike<number> }

export type Template = { w: number; h: number; data: Uint8Array }

// Grey by luma, or one colour channel (0 red, 1 green, 2 blue).
export type Channel = 'grey' | 0 | 1 | 2

const value = (d: ArrayLike<number>, i: number, ch: Channel) =>
  ch === 'grey' ? (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 : d[i + ch]

// A w*h patch whose pixel (i, j) covers the image from (ox + (x + i) * s, oy + (y + j) * s), one
// pixel of s image pixels on a side. Each pixel averages bilinear samples across its footprint, so a
// large screenshot shrinks without aliasing small digits.
export function sample(
  img: Pixels,
  ox: number,
  oy: number,
  s: number,
  x: number,
  y: number,
  w: number,
  h: number,
  ch: Channel = 'grey',
): Uint8Array {
  const n = Math.max(1, Math.ceil(s)) // samples per axis per pixel
  const at = (px: number, py: number) => value(img.data, (py * img.width + px) * 4, ch)
  const bilinear = (fx: number, fy: number) => {
    fx = Math.min(Math.max(fx, 0), img.width - 1)
    fy = Math.min(Math.max(fy, 0), img.height - 1)
    const x0 = Math.floor(fx)
    const y0 = Math.floor(fy)
    const x1 = Math.min(x0 + 1, img.width - 1)
    const y1 = Math.min(y0 + 1, img.height - 1)
    const tx = fx - x0
    const ty = fy - y0
    const top = at(x0, y0) * (1 - tx) + at(x1, y0) * tx
    const bottom = at(x0, y1) * (1 - tx) + at(x1, y1) * tx
    return top * (1 - ty) + bottom * ty
  }
  const out = new Uint8Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let sum = 0
      for (let b = 0; b < n; b++)
        for (let a = 0; a < n; a++)
          sum += bilinear(ox + (x + i + a / n) * s, oy + (y + j + b / n) * s)
      out[j * w + i] = Math.round(sum / (n * n))
    }
  return out
}

// Zero-mean normalised cross-correlation: 1 is identical, around 0 is unrelated.
export function similarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = a.length
  let ma = 0
  let mb = 0
  for (let i = 0; i < n; i++) {
    ma += a[i]
    mb += b[i]
  }
  ma /= n
  mb /= n
  let ab = 0
  let aa = 0
  let bb = 0
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma
    const db = b[i] - mb
    ab += da * db
    aa += da * da
    bb += db * db
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0
}

// Unpacks a template in a generated file.
export const grey = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
