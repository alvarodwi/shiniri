/// <reference types="node" />
// Node APIs read the shots; the app tsconfig has no Node types.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { decodePng } from '@/../scripts/png'
import type { Pixels } from '@/services/screenshot/pixels'

/** A real Inventory screenshot of scripts/case-shots/, by its file name in CASE_SHOTS. */
export const caseShot = (file: string): Pixels =>
  decodePng(readFileSync(join(import.meta.dirname, '../../../scripts/case-shots', file)))
