import { describe, expect, it } from 'vitest'

import { CASE_TEMPLATES } from './caseTemplates'
import { countBand, decodeCount, findSlots, readCases, REF_PITCH } from './readCases'
import { caseShot } from './readCases.fixture'

import { CASE_SHOTS } from '@/../scripts/caseShots'
import type { Pixels } from '@/services/screenshot/pixels'

// Fills a square of `side` reference pixels at (dx, dy) from slot k's anchor with flat grey.
function smudge(img: Pixels, k: number, dx: number, dy: number, side: number): Pixels {
  const grid = findSlots(img)!
  const s = grid.pitch / REF_PITCH
  const at = grid.slots[k]
  const data = Uint8Array.from(img.data)
  for (let y = Math.round(at.y + dy * s); y < at.y + (dy + side) * s; y++)
    for (let x = Math.round(at.x + dx * s); x < at.x + (dx + side) * s; x++)
      data.set([128, 128, 128], (y * img.width + x) * 4)
  return { ...img, data }
}

describe('readCases', () => {
  for (const [file, shot] of Object.entries(CASE_SHOTS))
    it(`reads ${file}`, () => {
      expect(readCases(caseShot(file), CASE_TEMPLATES)).toEqual(
        shot.cases.map(([hours, resource, count]) => ({ resource, hours, count })),
      )
    })

  it('matches the digits over the busy 24H art as well as elsewhere', () => {
    for (const [file, shot] of Object.entries(CASE_SHOTS)) {
      const img = caseShot(file)
      const grid = findSlots(img)!
      shot.cases.forEach(([hours, , count], k) => {
        if (hours !== 24) return
        const band = countBand(img, grid.slots[k + 1], grid.pitch / REF_PITCH)
        const read = decodeCount(band, CASE_TEMPLATES.glyphs)!
        expect(read.digits).toBe(String(count))
        expect(read.low).toBeGreaterThan(0.7)
      })
    }
  })

  const pc = 'Screenshot_20261127_183259.png'

  it('fills nothing when a count digit is smudged', () => {
    // Slot 11 is 1H core dust, x1010; the square covers its last digit.
    expect(readCases(smudge(caseShot(pc), 11, 67, -22, 20), CASE_TEMPLATES)).toMatch(
      /count unclear/,
    )
  })

  it('fails when the cases are out of order', () => {
    // Copy slot 1 (24H core dust) over slot 2, so the same case shows twice.
    const img = caseShot(pc)
    const grid = findSlots(img)!
    const [a, b] = [grid.slots[1], grid.slots[2]]
    const data = Uint8Array.from(img.data)
    const size = Math.round(grid.pitch)
    for (let y = Math.round(a.y) - size; y <= Math.round(a.y) + 2; y++)
      for (let x = Math.round(a.x) - 4; x < Math.round(a.x) + size - 4; x++) {
        const from = (y * img.width + x) * 4
        const to = (y * img.width + x + Math.round(b.x - a.x)) * 4
        data.copyWithin(to, from, from + 4)
      }
    expect(readCases({ ...img, data }, CASE_TEMPLATES)).toMatch(/order/)
  })

  it('rejects a screen with no grid', () => {
    const black = { width: 400, height: 300, data: new Uint8Array(400 * 300 * 4) }
    expect(readCases(black, CASE_TEMPLATES)).toMatch(/not recognised/)
  })
})
