import { defineStore } from 'pinia'

import { OVERCORE_TAB, ORDINARY_TAB } from '@/config/sheets'
import { pulls } from '@/services/gacha/pulls'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readMileages } from '@/services/mileage/mileage'
import type { Mileage } from '@/services/mileage/mileage'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { toRow } from '@/services/ordinary/ordinaryRows'
import { checkOvercores } from '@/services/overcore/overcore'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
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
    // Runs on every visit to the page, so it must not undo a save in flight or a typed entry.
    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      try {
        this.nikkes = await readNikkes(api)
        // The preview is a nicety: a failed read hides it and never blocks Save.
        const read = await readMileages(api).catch(() => null)
        this.mileage = read?.silver ?? null
        this.gems = read?.gems ?? null
        this.tix = read?.vouchers ?? null
        this.status = 'idle'
        return true
      } catch (e) {
        this.nikkes = []
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    add(name: string) {
      this.entry.names.push(name)
    },

    removeAt(i: number) {
      this.entry.names.splice(i, 1)
    },

    async save(api: SheetsApi = sheetsApi) {
      const row = this.row
      if (!this.canSave || !row) return
      this.status = 'saving'
      this.error = null
      this.lastSaved = null
      this.remark = null
      try {
        const entry = this.entry
        const oc = await checkOvercores(api, {
          from: 'Ordinary',
          detail: '',
          date: entry.date,
          names: entry.names,
          nikkes: this.nikkes,
        })
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [
            { tab: ORDINARY_TAB, rows: [row] },
            ...(oc.rows.length ? [{ tab: OVERCORE_TAB, rows: oc.rows }] : []),
          ],
          'Ordinary',
        )
        this.remark = oc.remark
        // Clear the form before reloading, so a failed reload can't leave the row to be saved twice.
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
