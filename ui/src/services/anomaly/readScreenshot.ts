// Reads module counts off the game's Total Reward screen (docs/decisions/0026).
// Pure: takes RGBA pixels, so tests run without a DOM. Coordinates are those of a 1920x1080
// screenshot; the game keeps its column centred and scales it with screen height.

// A relative .ts import, so the cut script runs this under plain node.
import { sample, similarity, type Pixels, type Template } from '../screenshot/pixels.ts'

export type { Pixels, Template }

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

// A grey w*h patch at (x, y) in 1080p coordinates, scaled with the screenshot's height about its
// horizontal centre.
export function patch(img: Pixels, x: number, y: number, w: number, h: number): Uint8Array {
  const s = img.height / BASE_H
  return sample(img, img.width / 2 - BASE_CX * s, 0, s, x, y, w, h)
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
