// Reads module counts off the game's Total Reward screen (docs/decisions/0026).
// Pure: takes RGBA pixels, so tests run without a DOM. Coordinates are those of a 1920x1080
// screenshot; the game keeps its column centred and scales it with screen height.

export type Pixels = { width: number; height: number; data: ArrayLike<number> }

export type Template = { w: number; h: number; data: Uint8Array }

export type Templates = {
  box: Template
  module: Template
  count: Record<1 | 2 | 3, Template>
}

export type ScreenshotRead = { double: boolean; normal: number[]; plus: number[] }

export const ROUNDS = 5
const BASE_H = 1080
const BASE_CX = 960

// Round rows: the first slot's top-left, the step between slots and rows, and the slot size.
export const GRID = { x: 767, y: 337, dx: 77.6, dy: 120.3, size: 58 }
const SLOTS = 6
// Inside a slot: the icon (clear of the count and the Reward+ badge) and the xN count.
export const ICON = { x: 6, y: 3, w: 46, h: 36 }
export const COUNT = { x: 38, y: 41, w: 20, h: 15 }
// The screenshot may sit a few pixels off the grid; the first box is searched this far each way.
const SHIFT = 4

// Below this a slot matches no template; a count must beat the runner-up by MARGIN.
const MATCH = 0.75
const MARGIN = 0.15

const luma = (d: ArrayLike<number>, i: number) =>
  (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000

// A grey w*h patch at (x, y) in 1080p coordinates. Each pixel averages bilinear samples across
// its footprint, so a taller screenshot shrinks without aliasing the small count digits.
export function patch(img: Pixels, x: number, y: number, w: number, h: number): Uint8Array {
  const s = img.height / BASE_H
  const cx = img.width / 2
  const n = Math.max(1, Math.ceil(s)) // samples per axis per pixel
  const at = (px: number, py: number) => luma(img.data, (py * img.width + px) * 4)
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
          sum += bilinear(cx + (x + i + a / n - BASE_CX) * s, (y + j + b / n) * s)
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

export const slotX = (col: number) => GRID.x + col * GRID.dx
export const slotY = (round: number) => GRID.y + round * GRID.dy

const iconAt = (img: Pixels, ox: number, oy: number, round: number, col: number) =>
  patch(img, slotX(col) + ox + ICON.x, slotY(round) + oy + ICON.y, ICON.w, ICON.h)

// The grid offset that best fits the first round's credit box.
function align(img: Pixels, t: Templates): { ox: number; oy: number; score: number } {
  let best = { ox: 0, oy: 0, score: -1 }
  for (let oy = -SHIFT; oy <= SHIFT; oy++)
    for (let ox = -SHIFT; ox <= SHIFT; ox++) {
      const score = similarity(iconAt(img, ox, oy, 0, 0), t.box.data)
      if (score > best.score) best = { ox, oy, score }
    }
  return best
}

// Module counts per round, or a reason the screen could not be read. Each round's BONUS slots
// run credit box, module, then on a double reward day a second box and module marked Reward+.
// A round with no module of a kind shows no slot for it.
export function readScreenshot(img: Pixels, t: Templates): ScreenshotRead | string {
  const notRecognised = 'Screen not recognised. Use the Total Reward screen.'
  if (img.width < img.height) return notRecognised
  const { ox, oy, score } = align(img, t)
  if (score < MATCH) return notRecognised
  const normal: number[] = []
  const plus: number[] = []
  let doubles = 0
  for (let r = 0; r < ROUNDS; r++) {
    let boxes = 0
    const got = [0, 0]
    for (let c = 0; c < SLOTS; c++) {
      const icon = iconAt(img, ox, oy, r, c)
      const box = similarity(icon, t.box.data)
      const mod = similarity(icon, t.module.data)
      if (Math.max(box, mod) < MATCH) break
      if (box > mod) {
        if (++boxes > 2) return notRecognised
        continue
      }
      if (boxes === 0) return notRecognised
      const count = readCount(img, slotX(c) + ox, slotY(r) + oy, t)
      if (!count) return `Round ${r + 1}: module count unclear. Enter it by hand.`
      got[boxes - 1] = count
    }
    if (boxes === 0) return notRecognised
    if (boxes === 2) doubles++
    normal.push(got[0])
    plus.push(got[1])
  }
  // Reward+ shows on every round of a double reward day or on none.
  if (doubles !== 0 && doubles !== ROUNDS) return notRecognised
  return { double: doubles === ROUNDS, normal, plus }
}

function readCount(img: Pixels, x: number, y: number, t: Templates): number {
  const p = patch(img, x + COUNT.x, y + COUNT.y, COUNT.w, COUNT.h)
  const scores = ([1, 2, 3] as const)
    .map((n) => ({ n, s: similarity(p, t.count[n].data) }))
    .sort((a, b) => b.s - a.s)
  return scores[0].s >= MATCH && scores[0].s - scores[1].s >= MARGIN ? scores[0].n : 0
}

// Round k's counts fill run 2k-1 and, on a double reward day, run 2k (Reward+); else run k.
export const toModuleCounts = (read: ScreenshotRead): number[] =>
  read.double ? read.normal.flatMap((n, i) => [n, read.plus[i]]) : read.normal
