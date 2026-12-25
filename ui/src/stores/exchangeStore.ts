import { defineStore } from 'pinia'

import { OVERCORE_TAB, EXCHANGE_TAB } from '@/config/sheets'
import { parseCopies, exchangePool, toRows } from '@/services/exchange/exchangeRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { SPARK, readMileages } from '@/services/mileage/mileage'
import type { Mileage, MileageKind } from '@/services/mileage/mileage'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { checkOvercores, findOvercores, readCopyStarts } from '@/services/overcore/overcore'
import type { Overcore } from '@/services/overcore/overcore'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import { EXCHANGE_SOURCES } from '@/types/exchange'
import type { ExchangeEntry } from '@/types/exchange'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): ExchangeEntry => ({
  date: gameDay(),
  source: EXCHANGE_SOURCES[0],
  target: '',
  copies: '1',
  notes: '',
})

type State = {
  entry: ExchangeEntry
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  lastSaved: string | null
  remark: string | null
  // Roster copy counts for the outcome preview; null when unread or the read failed.
  starts: Awaited<ReturnType<typeof readCopyStarts>> | null
  // Mileage balances for the spend preview; null when unread or the read failed.
  mileages: Record<MileageKind, Mileage | null> | null
}

export const useExchangeStore = defineStore('exchange', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    status: 'idle',
    error: null,
    lastSaved: null,
    remark: null,
    starts: null,
    mileages: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, newEntry()),
    rows: (state) => toRows(state.entry),
    pool: (state) => exchangePool(state.nikkes, state.entry.source),
    // Where the target stands now and after this exchange, against the roster read on load.
    outcome(state): { from: number; to: number; overcores: Overcore[] } | null {
      const n = parseCopies(state.entry.copies)
      const target = state.entry.target.trim()
      if (!state.starts || !target || !n) return null
      const from = state.starts.start(target)
      const names = Array<string>(n).fill(target)
      return { from, to: from + n, overcores: findOvercores(names, state.entry.date, state.starts) }
    },
    // The picked mileage before and after this exchange; null for Union Chip or an unknown balance.
    spend(state): { kind: MileageKind; before: Mileage; after: number } | null {
      const s = state.entry.source
      const kind = s === 'Gold Mileage' ? 'gold' : s === 'Silver Mileage' ? 'silver' : null
      const before = kind && state.mileages?.[kind]
      if (!kind || !before) return null
      return {
        kind,
        before,
        after: before.balance - SPARK * (parseCopies(state.entry.copies) ?? 0),
      }
    },
    canSave(): boolean {
      return (
        this.rows !== null &&
        this.nikkes.length > 0 &&
        this.status !== 'loading' &&
        this.status !== 'saving'
      )
    },
  },

  actions: {
    discard() {
      this.entry = newEntry()
    },
    // Runs on every visit to the page, so it must not undo a save in flight or a typed entry.
    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      try {
        this.nikkes = await readNikkes(api)
        // The preview is a nicety: a failed read hides it, and Save re-reads these tabs anyway.
        this.starts = await readCopyStarts(api).catch(() => null)
        this.mileages = await readMileages(api).catch(() => null)
        this.status = 'idle'
        return true
      } catch (e) {
        this.nikkes = []
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    setSource(s: string) {
      this.entry.source = s
      if (!this.pool.some((n) => n.name === this.entry.target)) this.entry.target = ''
    },

    async save(api: SheetsApi = sheetsApi) {
      const rows = this.rows
      if (!this.canSave || !rows) return
      this.status = 'saving'
      this.error = null
      this.lastSaved = null
      this.remark = null
      try {
        const entry = this.entry
        const oc = await checkOvercores(api, {
          from: 'Exchange',
          detail: entry.source,
          date: entry.date,
          names: Array(parseCopies(entry.copies) ?? 0).fill(entry.target),
          nikkes: this.nikkes,
        })
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [
            { tab: EXCHANGE_TAB, rows },
            ...(oc.rows.length ? [{ tab: OVERCORE_TAB, rows: oc.rows }] : []),
          ],
          'Exchange',
        )
        this.remark = oc.remark
        // Clear the form before reloading, so a failed reload can't leave the rows to be saved twice.
        this.entry = newEntry()
        this.lastSaved = updatedRanges[0]
        this.status = 'idle' // the write is done; let load run
        if (await this.load(api)) this.status = 'saved'
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
      }
    },
  },
})
