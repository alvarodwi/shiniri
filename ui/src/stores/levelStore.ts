import { defineStore } from 'pinia'

import { LEVEL_STEP } from '@/config/limits'
import { LEVEL_TAB } from '@/config/sheets'
import { cellToIsoDate } from '@/services/anomaly/anomalyRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import {
  type LevelPoint,
  lastLevel,
  levelHistory,
  levelSteps,
  toRows,
} from '@/services/level/levelRows'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import { gameDay } from '@/utils/gameDay'

// The last level and its date as ISO text, plus the history for the chart. Read unformatted so the
// display format can't matter.
async function readLast(api: SheetsApi) {
  const rows = await api.getValues(
    LEVEL_TAB.spreadsheetId,
    `'${LEVEL_TAB.tab}'!A:B`,
    'UNFORMATTED_VALUE',
  )
  const entry = lastLevel(rows.map((r) => String(r[0] ?? '')))
  const history = levelHistory(rows)
  if (!entry) return { level: null, date: null, history }
  const b = String(rows[entry.row - 1]?.[1] ?? '')
  return { level: entry.level, date: cellToIsoDate(b) || null, history }
}

// "8 Nov 2026" for an ISO date; the sheet and the axis keep ISO.
export const prettyDate = (iso: string) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''

// ISO dates compare as text. A date before the last level's would make its daysElapsed negative.
const dateProblem = (date: string, lastDate: string | null): string | null =>
  !date
    ? 'Pick a date.'
    : lastDate && date < lastDate
      ? `Date is before the last logged level (${prettyDate(lastDate)}).`
      : null

export const useLevelStore = defineStore('level', {
  state: () => ({
    date: gameDay(),
    last: null as number | null,
    lastDate: null as string | null,
    history: [] as LevelPoint[],
    target: null as number | null,
    note: '',
    status: 'idle' as 'idle' | 'loading' | 'saving' | 'saved' | 'error',
    error: null as string | null,
    lastSaved: null as { updatedRange: string; count: number } | null,
  }),

  getters: {
    steps: (state) => levelSteps(state.last, state.target ?? 0),
    dateProblem: (state) => dateProblem(state.date, state.lastDate),
    canSave(): boolean {
      return (
        this.steps.length > 0 &&
        !this.dateProblem &&
        // Save re-arms only once the level or date is edited, so a stray second tap can't log a duplicate.
        this.status !== 'saved' &&
        this.status !== 'loading' &&
        this.status !== 'saving'
      )
    },
  },

  actions: {
    // The page calls this on any level or date edit, which re-arms Save after a save.
    edited() {
      if (this.status === 'saved') this.status = 'idle'
    },

    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      this.status = 'loading'
      this.error = null
      try {
        const { level, date, history } = await readLast(api)
        this.last = level
        this.lastDate = date
        this.history = history
        this.target = level === null ? null : level + LEVEL_STEP
        this.status = 'idle'
        return true
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    async save(api: SheetsApi = sheetsApi) {
      if (!this.canSave) return
      this.status = 'saving'
      this.error = null
      this.lastSaved = null
      try {
        // Re-read at save time: another device may have logged a level since this page loaded.
        const { level, date } = await readLast(api)
        this.last = level
        this.lastDate = date
        const target = this.target ?? 0
        const steps = levelSteps(this.last, target)
        if (!steps.length)
          throw new Error(`Level ${target} is not above the last logged level (${this.last}).`)
        const problem = dateProblem(this.date, this.lastDate)
        if (problem) throw new Error(problem)
        const rows = toRows(steps, this.date, this.note)
        const { updatedRanges } = await writeTabsAtEnd(api, [{ tab: LEVEL_TAB, rows }], 'Level')
        // Clear the note before reloading, so a failed reload can't leave it to be saved twice.
        this.note = ''
        this.lastSaved = { updatedRange: updatedRanges[0], count: rows.length }
        if (await this.load(api)) {
          // Blank the level so the form waits for the next pick instead of looking armed.
          this.target = null
          this.status = 'saved'
        }
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
      }
    },
  },
})
