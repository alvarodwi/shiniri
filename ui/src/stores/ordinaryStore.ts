import { defineStore } from 'pinia'

import { ORDINARY_TAB } from '@/config/sheets'
import { pulls } from '@/services/gacha/pulls'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readMileages } from '@/services/mileage/mileage'
import type { Mileage } from '@/services/mileage/mileage'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { toRow } from '@/services/ordinary/ordinaryRows'
import { sheetsApi } from '@/stores/authStore'
import { loadForm, saveForm } from '@/stores/pullForm'
import type { OrdinaryEntry } from '@/types/ordinary'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): OrdinaryEntry => ({
  date: gameDay(),
  gems: '',
  tix: '',
  names: [],
  notes: '',
})

type State = {
  entry: OrdinaryEntry
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  reread: boolean
  seen: number
  lastSaved: string | null
  remark: string | null
  // The silver mileage balance before this entry; null when unknown.
  mileage: Mileage | null
  // The gem and recruit voucher balances before this entry; null when unknown.
  gems: Mileage | null
  tix: Mileage | null
}

export const useOrdinaryStore = defineStore('ordinary', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    status: 'idle',
    error: null,
    reread: false,
    seen: 0,
    lastSaved: null,
    remark: null,
    mileage: null,
    gems: null,
    tix: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, newEntry()),
    row: (state) => toRow(state.entry),
    pool: (state) => ssrPool(state.nikkes, { overspec: true, limited: false }),
    // Each pull earns 1 mileage.
    mileageAfter: (state) =>
      state.mileage &&
      state.mileage.balance + (pulls({ gems: state.entry.gems, tix: state.entry.tix })?.times ?? 0),
    // The typed gems and tix leave the balances.
    gemsAfter: (state) => state.gems && state.gems.balance - (pulls(state.entry)?.gems ?? 0),
    tixAfter: (state) => state.tix && state.tix.balance - (pulls(state.entry)?.tix ?? 0),
    canSave(): boolean {
      return (
        this.row !== null &&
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
        // The preview is a nicety: a failed read hides it and never blocks Save.
        const read = await readMileages(api).catch(() => null)
        this.mileage = read?.silver ?? null
        this.gems = read?.gems ?? null
        this.tix = read?.vouchers ?? null
      })
    },

    add(name: string) {
      this.entry.names.push(name)
    },

    removeAt(i: number) {
      this.entry.names.splice(i, 1)
    },

    async save(api: SheetsApi = sheetsApi) {
      await saveForm(this, api, {
        tab: ORDINARY_TAB,
        from: 'Ordinary',
        date: this.entry.date,
        names: this.entry.names,
        rows: this.row && [this.row],
      })
    },
  },
})
