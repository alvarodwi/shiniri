import { defineStore } from 'pinia'

import { LEVEL_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import {
  type LevelPoint,
  lastLevel,
  levelChoices,
  levelHistory,
  levelSteps,
  toRows,
} from '@/services/level/levelRows'
import { readTabs } from '@/services/sheets/tabReader'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import { gameDay } from '@/utils/gameDay'
import { prettyDate } from '@/utils/prettyDate'

// The last level and its date as ISO text, plus the history for the chart.
async function readLast(api: SheetsApi) {
  const t = (await readTabs(api, [{ tab: LEVEL_TAB, columns: ['synchroLevel', 'date'] }]))[
    LEVEL_TAB.tab
  ]
  const entry = lastLevel(t)
  return { level: entry?.level ?? null, date: entry?.date ?? null, history: levelHistory(t) }
}

// ISO dates compare as text. A date before the last level's would make its daysElapsed negative.
const dateProblem = (date: string, lastDate: string | null): string | null =>
  !date
    ? 'Pick a date.'
    : lastDate && date < lastDate
      ? `Date is before the last logged level (${prettyDate(lastDate)}).`
      : null

type State = {
  date: string
  last: number | null
  lastDate: string | null
  history: LevelPoint[]
  target: number | null
  // The level was picked by hand, so a read must not undo it.
  picked: boolean
  note: string
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  // The last read failed: until it works, the levels to choose from are unknown.
  reread: boolean
  lastSaved: { updatedRange: string; count: number } | null
}

export const useLevelStore = defineStore('level', {
  state: (): State => ({
    date: gameDay(),
    last: null,
    lastDate: null,
    history: [],
    target: null,
    picked: false,
    note: '',
    status: 'idle',
    error: null,
    reread: false,
    lastSaved: null,
  }),

  getters: {
    steps: (state) => levelSteps(state.last, state.target ?? 0),
    isDirty: (state) => state.picked || !!state.note.trim(),
    dateProblem: (state) => dateProblem(state.date, state.lastDate),
    canSave(): boolean {
      return (
        this.steps.length > 0 &&
        !this.dateProblem &&
        !this.reread &&
        // Save re-arms only once the level or date is edited, so a stray second tap can't log a duplicate.
        this.status !== 'saved' &&
        this.status !== 'loading' &&
        this.status !== 'saving'
      )
    },
  },

  actions: {
    pick(level: number | null) {
      this.target = level
      this.picked = true
      this.edited()
    },

    // Any level or date edit re-arms Save after a save.
    edited() {
      if (this.status === 'saved') this.status = 'idle'
    },

    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      this.status = 'loading'
      this.error = null
      this.reread = false
      try {
        const { level, date, history } = await readLast(api)
        this.last = level
        this.lastDate = date
        this.history = history
        this.picked &&= levelSteps(level, this.target ?? 0).length > 0
        if (!this.picked) this.target = level === null ? null : levelChoices(level)[0]
        this.status = 'idle'
        return true
      } catch (e) {
        this.status = 'error'
        this.reread = true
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
        const { level, date, history } = await readLast(api)
        this.last = level
        this.lastDate = date
        this.history = history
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
        this.picked = false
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
