import { defineStore } from 'pinia'

import { EXCHANGE_TAB } from '@/config/sheets'
import { parseCopies, exchangePool, toRows } from '@/services/exchange/exchangeRows'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { SPARK, readMileages } from '@/services/mileage/mileage'
import type { Mileage, MileageKind } from '@/services/mileage/mileage'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { findOvercores, readCopyStarts } from '@/services/overcore/overcore'
import type { Overcore } from '@/services/overcore/overcore'
import { sheetsApi } from '@/stores/authStore'
import { loadForm, saveForm } from '@/stores/pullForm'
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
  reread: boolean
  seen: number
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
    reread: false,
    seen: 0,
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
    // The picked mileage before and after this exchange; null for a source without mileage or an unknown balance.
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
    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      return loadForm(this, api, async () => {
        // The preview is a nicety: a failed read hides it, and Save re-reads these tabs anyway.
        this.starts = await readCopyStarts(api).catch(() => null)
        this.mileages = await readMileages(api).catch(() => null)
      })
    },

    setSource(s: string) {
      this.entry.source = s
      if (!this.pool.some((n) => n.name === this.entry.target)) this.entry.target = ''
    },

    async save(api: SheetsApi = sheetsApi) {
      await saveForm(this, api, {
        tab: EXCHANGE_TAB,
        from: 'Exchange',
        detail: this.entry.source,
        date: this.entry.date,
        names: Array<string>(parseCopies(this.entry.copies) ?? 0).fill(this.entry.target),
        rows: this.rows,
      })
    },
  },
})
