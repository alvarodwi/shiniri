/// <reference types="node" />
// Node APIs read the fixtures; the app tsconfig has no Node types.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import { readScreenshot, toModuleCounts } from './readScreenshot'
import type { Pixels } from './readScreenshot'
import { TEMPLATES } from './readTemplates'

// Matches FIXTURE in scripts/cut-anomaly-templates.ts: a grey crop of a 1920x1080 screenshot.
const FIXTURE = { x: 680, y: 300, w: 560, h: 600 }

// The crop pasted back onto a black frame of the given size, centred as the game centres it.
function frame(day: string, width = 1920, height = 1080): Pixels {
  const grey = gunzipSync(readFileSync(join(import.meta.dirname, `fixtures/${day}.bin.gz`)))
  const data = new Uint8Array(width * height * 4)
  const left = FIXTURE.x + (width - 1920) / 2
  for (let y = 0; y < FIXTURE.h; y++)
    for (let x = 0; x < FIXTURE.w; x++) {
      const v = grey[y * FIXTURE.w + x]
      data.set([v, v, v, 255], ((FIXTURE.y + y) * width + left + x) * 4)
    }
  return { width, height, data }
}

describe('readScreenshot', () => {
  it('reads a normal day', () => {
    expect(readScreenshot(frame('2026-12-03'), TEMPLATES)).toEqual({
      double: false,
      normal: [1, 0, 2, 1, 1],
      plus: [0, 0, 0, 0, 0],
    })
  })

  it('reads a double reward day, including rounds with no module of a kind', () => {
    expect(readScreenshot(frame('2026-12-13'), TEMPLATES)).toEqual({
      double: true,
      normal: [2, 0, 1, 2, 3],
      plus: [1, 1, 0, 0, 0],
    })
    expect(readScreenshot(frame('2026-12-19'), TEMPLATES)).toEqual({
      double: true,
      normal: [1, 2, 1, 1, 1],
      plus: [2, 1, 0, 1, 2],
    })
  })

  it('reads a wider phone screenshot from its centre', () => {
    expect(readScreenshot(frame('2026-12-03', 2400), TEMPLATES)).toMatchObject({
      normal: [1, 0, 2, 1, 1],
    })
  })

  it('reads a shot a few pixels off the grid', () => {
    const img = frame('2026-12-13')
    const shifted = new Uint8Array(img.data.length)
    shifted.set(
      (img.data as Uint8Array).subarray(0, img.data.length - (3 * 1920 + 2) * 4),
      (3 * 1920 + 2) * 4,
    )
    expect(readScreenshot({ ...img, data: shifted }, TEMPLATES)).toMatchObject({
      normal: [2, 0, 1, 2, 3],
    })
  })

  it('rejects anything else', () => {
    const black = { width: 1920, height: 1080, data: new Uint8Array(1920 * 1080 * 4) }
    expect(readScreenshot(black, TEMPLATES)).toMatch(/not recognised/)
    expect(readScreenshot({ ...black, width: 1080, height: 1920 }, TEMPLATES)).toMatch(
      /not recognised/,
    )
  })
})

describe('toModuleCounts', () => {
  it('gives one run per round on a normal day', () => {
    expect(
      toModuleCounts({ double: false, normal: [1, 0, 2, 1, 1], plus: [0, 0, 0, 0, 0] }),
    ).toEqual([1, 0, 2, 1, 1])
  })

  it('gives each round two runs in a row on a double reward day', () => {
    expect(
      toModuleCounts({ double: true, normal: [2, 0, 1, 2, 3], plus: [1, 1, 0, 0, 0] }),
    ).toEqual([2, 1, 0, 1, 1, 0, 2, 0, 3, 0])
  })
})
