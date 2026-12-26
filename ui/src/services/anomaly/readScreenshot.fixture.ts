/// <reference types="node" />
// Node APIs read the fixtures; the app tsconfig has no Node types.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

import type { Pixels } from '@/services/screenshot/pixels'

// Matches FIXTURE in scripts/cut-anomaly-templates.ts: a grey crop of a 1920x1080 screenshot.
const FIXTURE = { x: 680, y: 300, w: 560, h: 600 }

/** The crop pasted back onto a black frame of the given size, centred as the game centres it. */
export function frame(day: string, width = 1920, height = 1080): Pixels {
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
