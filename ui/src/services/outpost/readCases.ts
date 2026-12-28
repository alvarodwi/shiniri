// Reads Resource Case counts off the game's Inventory grid (docs/decisions/0026).
// Pure: takes RGBA pixels, so tests run without a DOM. PC shots are landscape with many columns,
// phone shots portrait with five, and either may be cropped, so the grid is found from the
// pixels: every slot has a saturated rarity bar along its bottom. Coordinates inside a slot are in
// reference pixels (a 1080p PC shot, slot pitch REF_PITCH) from the bar's left end and bottom edge.

import type { Resource } from './outpost'

import { sample, similarity, type Pixels, type Template } from '@/services/screenshot/pixels'

export type CaseTemplates = {
  // By `${resource}:${group}`: the case art and its frame (one frame colour per group).
  kinds: Record<string, Template>
  // The "24H" ... "1H" label.
  hours: Record<number, Template>
  // Count glyphs, 0-9 and x.
  glyphs: Record<string, Template>
}

export type CaseCount = { resource: Resource; hours: number; count: number }

export const REF_PITCH = 96.75

// The frame colour groups sizes: 24H, then 12H and 8H, then 4H, 2H and 1H.
export const GROUP: Record<number, number> = { 24: 24, 12: 12, 8: 12, 4: 4, 2: 4, 1: 4 }
const IN_GROUP: Record<number, number[]> = { 24: [24], 12: [12, 8], 4: [4, 2, 1] }

// The game's order of the cases, read left to right, row by row.
export const ORDER: [number, Resource][] = [
  [24, 'coreDust'],
  [24, 'battleData'],
  [24, 'credits'],
  [12, 'coreDust'],
  [8, 'coreDust'],
  [12, 'battleData'],
  [8, 'battleData'],
  [12, 'credits'],
  [8, 'credits'],
  [4, 'coreDust'],
  [2, 'coreDust'],
  [1, 'coreDust'],
  [4, 'battleData'],
  [2, 'battleData'],
  [1, 'battleData'],
  [4, 'credits'],
  [2, 'credits'],
  [1, 'credits'],
]

const NAME: Record<Resource, string> = {
  coreDust: 'core dust',
  battleData: 'battle data',
  credits: 'credits',
}

// A slot's art must reach MATCH to be a case at all (cases score near 1, other items about half);
// every pick must beat the runner-up by MARGIN.
const MATCH = 0.85
const MARGIN = 0.03
// Each count glyph must score this (the samples keep at least 0.75) and beat every other glyph at
// its place by this (the samples keep at least 0.05; 3 and 9 are the closest pair).
const GLYPH_MATCH = 0.4
const GLYPH_MARGIN = 0.03

// --- The grid ---

export type Slot = { x: number; y: number }

// A rarity bar pixel: strongly coloured, where the art and the page are mostly grey.
const SAT = 90
const MIN_RUN = 20

function rowRuns(img: Pixels, y: number): [number, number][] {
  const d = img.data
  const out: [number, number][] = []
  let start = -1
  for (let x = 0; x <= img.width; x++) {
    let sat = false
    if (x < img.width) {
      const i = (y * img.width + x) * 4
      sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > SAT
    }
    if (sat && start < 0) start = x
    if (!sat && start >= 0) {
      if (x - start >= MIN_RUN) out.push([start, x - start])
      start = -1
    }
  }
  return out
}

// Least squares line through (i, v): the start and the step.
function fitLine(is: number[], vs: number[]): [number, number] {
  const n = is.length
  const mi = is.reduce((a, b) => a + b, 0) / n
  const mv = vs.reduce((a, b) => a + b, 0) / n
  let num = 0
  let den = 0
  for (let k = 0; k < n; k++) {
    num += (is[k] - mi) * (vs[k] - mv)
    den += (is[k] - mi) ** 2
  }
  const step = num / den
  return [mv - step * mi, step]
}

// Every slot in reading order, and the slot pitch in image pixels; null if no grid is found.
export function findSlots(img: Pixels): { pitch: number; slots: Slot[] } | null {
  const rows = Array.from({ length: img.height }, (_, y) => rowRuns(img, y))
  // The bar length: the length most bars on one row share.
  let best = 0
  let bar = 0
  for (const r of rows) {
    if (r.length < 2) continue
    for (const l of [...new Set(r.map(([, len]) => len))].sort((a, b) => a - b)) {
      const n = r.filter(([, len]) => Math.abs(len - l) <= 1).length
      if (n > best) [best, bar] = [n, l]
    }
  }
  if (!bar) return null
  const tol = Math.max(2, Math.round(bar * 0.03))
  // Rows of slots: each bar's last full row is its crisp bottom edge.
  const found: { y: number; xs: number[] }[] = []
  let last = -Infinity
  rows.forEach((r, y) => {
    const full = r.filter(([, len]) => Math.abs(len - bar) <= tol).map(([s]) => s)
    if (!full.length) return
    if (y - last > bar / 2) found.push({ y, xs: [] })
    last = y
    const row = found[found.length - 1]
    row.y = y
    for (const s of full) if (row.xs.every((t) => Math.abs(s - t) > bar / 4)) row.xs.push(s)
  })
  const raw = found.flatMap(({ y, xs }) => xs.sort((a, b) => a - b).map((x) => ({ x, y })))
  // Snap to a fitted grid for sub-pixel positions; the bar spans about 0.785 of the pitch.
  const guess = bar / 0.785
  const minX = Math.min(...raw.map((s) => s.x))
  const minY = Math.min(...raw.map((s) => s.y))
  const cols = raw.map((s) => Math.round((s.x - minX) / guess))
  const lines = raw.map((s) => Math.round((s.y - minY) / guess))
  const [x0, px] =
    new Set(cols).size > 1
      ? fitLine(
          cols,
          raw.map((s) => s.x),
        )
      : [minX, guess]
  const [y0, py] =
    new Set(lines).size > 1
      ? fitLine(
          lines,
          raw.map((s) => s.y),
        )
      : [raw.reduce((a, s) => a + s.y, 0) / raw.length, px]
  return { pitch: px, slots: cols.map((c, k) => ({ x: x0 + c * px, y: y0 + lines[k] * py })) }
}

// --- What the reader looks at in a slot (s: image pixels per reference pixel) ---

export function kindPatch(img: Pixels, at: Slot, s: number): Uint8Array {
  const rgb = ([0, 1, 2] as const).map((ch) => sample(img, at.x, at.y, s * 2, 2, -28, 32, 17, ch))
  const out = new Uint8Array(rgb[0].length * 3)
  rgb.forEach((c, k) => out.set(c, k * c.length))
  return out
}

export const hoursPatch = (img: Pixels, at: Slot, s: number) =>
  sample(img, at.x, at.y, s / 2, 52, -132, 32, 28)

// The count band, four samples per reference pixel, softened (sigma 0.75 reference pixels) so the
// glyphs match across scales and JPEG noise. Everything darker than FLOOR is raised to it: the
// digits are near white, so this flattens the case art behind them and one set of glyphs fits all.
const Q = 4
const FLOOR = 150
const BAND = { x: 40, y: -22, w: 36, h: 22 }
export function countBand(img: Pixels, at: Slot, s: number): Float32Array {
  const w = BAND.w * Q
  const h = BAND.h * Q
  const band = sample(img, at.x, at.y, s / Q, BAND.x * Q, BAND.y * Q, w, h)
  return blur(
    band.map((v) => Math.max(v, FLOOR)),
    w,
    h,
    3,
  )
}

function blur(src: ArrayLike<number>, w: number, h: number, sigma: number): Float32Array {
  const r = Math.floor(3 * sigma) + 1
  const k = Array.from({ length: 2 * r + 1 }, (_, i) =>
    Math.exp(-((i - r) ** 2) / (2 * sigma ** 2)),
  )
  const sum = k.reduce((a, b) => a + b, 0)
  const pass = (a: ArrayLike<number>, horizontal: boolean) => {
    const out = new Float32Array(w * h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0
        for (let i = -r; i <= r; i++) {
          const xx = horizontal ? Math.min(w - 1, Math.max(0, x + i)) : x
          const yy = horizontal ? y : Math.min(h - 1, Math.max(0, y + i))
          v += a[yy * w + xx] * k[i + r]
        }
        out[y * w + x] = v / sum
      }
    return out
  }
  return pass(pass(src, true), false)
}

// --- The count ---

export const GLYPHS = '0123456789x'
// Advance in reference pixels; the font is condensed and its 1 narrow.
export const WIDTH: Record<string, number> = Object.fromEntries(
  [...GLYPHS].map((g) => [g, g === '1' ? 4 : g === 'x' ? 6 : 6.75]),
)
// Where the last digit ends, and the glyph rows, in reference pixels.
export const RIGHT = 73.75
const TOP = -21
const GLYPH_H = 18
const steps = (from: number, to: number, by: number) =>
  Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by)
export const DYS = [-0.5, 0, 0.5]
export const STARTS = steps(RIGHT - 0.5, RIGHT + 0.5, 0.25)
export const JITTER = steps(-0.5, 0.5, 0.25)
const X_JITTER = steps(-1.5, 1.5, 0.25)

// The glyph ending at x1 (reference pixels), at half the band's resolution; null off the band.
export function cell(band: Float32Array, x1: number, g: string, dy: number): Float32Array | null {
  const bw = BAND.w * Q
  const i1 = Math.floor((x1 - BAND.x) * Q + 0.5)
  const i0 = i1 - Math.floor(WIDTH[g] * Q + 0.5)
  const iy = Math.floor((TOP + dy - BAND.y) * Q + 0.5)
  if (i0 < 0 || i1 > bw) return null
  const w = (i1 - i0) >> 1
  const h = (GLYPH_H * Q) >> 1
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = (iy + 2 * y) * bw + i0 + 2 * x
      out[y * w + x] = (band[p] + band[p + 1] + band[p + bw] + band[p + bw + 1]) / 4
    }
  return out
}

const score = (c: Float32Array | null, t: Template | undefined) =>
  c && t && c.length === t.data.length ? similarity(c, t.data) : -1

type Beam = {
  tot: number
  n: number
  pos: number
  digits: string
  dy: number
  low: number
  gap: number
}

// Reads "xN" right to left: a beam search over glyph strings, each glyph placed one advance left
// of the last (with a little jitter), until the x. The best string, with its weakest glyph score
// (low) and its weakest lead over another glyph at the same place (gap).
export function decodeCount(
  band: Float32Array,
  glyphs: Record<string, Template>,
): Beam | undefined {
  let beams: Beam[] = DYS.flatMap((dy) =>
    STARTS.map((pos) => ({ tot: 0, n: 0, pos, digits: '', dy, low: 1, gap: 1 })),
  )
  const done: Beam[] = []
  for (let step = 0; step < 6 && beams.length; step++) {
    const next: Beam[] = []
    for (const b of beams) {
      const tries = [...GLYPHS].flatMap((g) => {
        if (step === 0 && g === 'x') return []
        const js = step === 0 ? [0] : g === 'x' ? X_JITTER : JITTER
        let m = -2
        let j = 0
        for (const jj of js) {
          const sc = score(cell(band, b.pos + jj, g, b.dy), glyphs[g])
          if (sc > m) [m, j] = [sc, jj]
        }
        return [{ g, m, j }]
      })
      for (const { g, m, j } of tries) {
        const rival = Math.max(...tries.filter((t) => t.g !== g).map((t) => t.m))
        const low = Math.min(b.low, m)
        const gap = Math.min(b.gap, m - rival)
        if (g === 'x') {
          if (b.n) done.push({ ...b, tot: b.tot + m, n: b.n + 1, low, gap })
        } else
          next.push({
            ...b,
            tot: b.tot + m,
            n: b.n + 1,
            pos: b.pos + j - WIDTH[g],
            digits: g + b.digits,
            low,
            gap,
          })
      }
    }
    beams = next.sort((a, b) => b.tot / b.n - a.tot / a.n).slice(0, 30)
  }
  return done.sort((a, b) => b.tot / b.n - a.tot / a.n)[0]
}

// The count, or 0 when any glyph is unclear.
export function readCount(band: Float32Array, glyphs: Record<string, Template>): number {
  const best = decodeCount(band, glyphs)
  return best && best.low >= GLYPH_MATCH && best.gap >= GLYPH_MARGIN ? Number(best.digits) : 0
}

// --- The reader ---

const ranked = <K>(p: ArrayLike<number>, ts: [K, Template][]) =>
  ts.map(([k, t]) => ({ k, s: similarity(p, t.data) })).sort((a, b) => b.s - a.s)

// Every Resource Case in the shot with its count, or a reason the shot could not be read. Cases
// you own none of are absent; the rest must sit in the game's order, one after another.
export function readCases(img: Pixels, t: CaseTemplates): CaseCount[] | string {
  const notRecognised = 'Screen not recognised. Use the Inventory, Consumable tab.'
  const grid = findSlots(img)
  if (!grid) return notRecognised
  const s = grid.pitch / REF_PITCH
  const kinds = Object.entries(t.kinds)
  const found: (CaseCount & { slot: number; order: number })[] = []
  for (const [slot, at] of grid.slots.entries()) {
    const [first, second] = ranked(kindPatch(img, at, s), kinds)
    if (first.s < MATCH) continue // another item
    if (first.s - second.s < MARGIN) return 'A case is unclear. Enter the counts by hand.'
    const [resource, group] = first.k.split(':') as [Resource, string]
    let hours = Number(group)
    const sizes = IN_GROUP[hours]
    if (sizes.length > 1) {
      const [h1, h2] = ranked(
        hoursPatch(img, at, s),
        sizes.map((h) => [h, t.hours[h]] as [number, Template]),
      )
      if (h1.s - h2.s < MARGIN)
        return `A ${NAME[resource]} case's size is unclear. Enter the counts by hand.`
      hours = h1.k
    }
    const count = readCount(countBand(img, at, s), t.glyphs)
    if (!count) return `${hours}H ${NAME[resource]}: count unclear. Enter it by hand.`
    const order = ORDER.findIndex(([h, r]) => h === hours && r === resource)
    found.push({ resource, hours, count, slot, order })
  }
  if (!found.length) return 'No resource cases found. Use the Inventory, Consumable tab.'
  const inOrder = found.every(
    (f, k) => !k || (f.slot === found[k - 1].slot + 1 && f.order > found[k - 1].order),
  )
  if (!inOrder) return "Cases out of the game's order. Use the Inventory, Consumable tab."
  return found.map(({ resource, hours, count }) => ({ resource, hours, count }))
}
