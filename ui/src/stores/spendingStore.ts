import { defineStore } from 'pinia'

import { SPENDING_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { readTabs } from '@/services/sheets/tabReader'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import {
  lastPrices,
  packageName,
  pastNames,
  spendingPool,
  suggestedPlatform,
  toHistory,
  toRow,
} from '@/services/spending/spendingRows'
import type { Purchase } from '@/services/spending/spendingRows'
import { cachedSheetsApi, sheetsApi } from '@/stores/authStore'
import type { SpendingEntry } from '@/types/spending'
import { isEntryDirty } from '@/utils/dirty'
import { wibDay } from '@/utils/wibTimestamp'

// A purchase belongs to its calendar day in WIB, not the game day.
const newEntry = (): SpendingEntry => ({
  date: wibDay(),
  type: '',
  name: '',
  ssr: '',
  month: '',
  priceIdr: '',
  priceUsd: '',
  platform: '',
  notes: '',
})

const HISTORY_COLUMNS = ['packageName', 'type', 'priceIdr', 'priceUsd', 'platform']
const readHistory = async (api: SheetsApi): Promise<Purchase[]> =>
  toHistory(
    (await readTabs(api, [{ tab: SPENDING_TAB, columns: HISTORY_COLUMNS }]))[SPENDING_TAB.tab],
  )

type State = {
  entry: SpendingEntry
  // What the form started from: after a save it keeps the type, the prices and the platform.
  fresh: SpendingEntry
  nikkes: Nikke[]
  history: Purchase[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  // The last read failed, so reading again is the way on.
  reread: boolean
  lastSaved: string | null
}

export const useSpendingStore = defineStore('spending', {
  state: (): State => ({
    entry: newEntry(),
    fresh: newEntry(),
    nikkes: [],
    history: [],
    status: 'idle',
    error: null,
    reread: false,
    lastSaved: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, state.fresh),
    pool: (state) => spendingPool(state.nikkes),
    name: (state) => packageName(state.entry),
    pastNames: (state) => pastNames(state.history, state.entry.type),
    // A platform the owner tapped wins; otherwise the one this package or type last used.
    platform(): string {
      return this.entry.platform || suggestedPlatform(this.history, this.name, this.entry.type)
    },
    row(): ReturnType<typeof toRow> {
      return toRow(this.entry, this.platform)
    },
    canSave(): boolean {
      return this.row !== null && this.status !== 'loading' && this.status !== 'saving'
    },
  },

  actions: {
    // Runs on every visit to the page, so it must not undo a save in flight or a typed entry.
    async load(api: SheetsApi = cachedSheetsApi): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      this.reread = false
      try {
        ;[this.history, this.nikkes] = await Promise.all([readHistory(api), readNikkes(api)])
        this.status = 'idle'
        return true
      } catch (e) {
        this.status = 'error'
        this.reread = true
        this.error = (e as Error).message
        return false
      }
    },

    // Clears what the new type doesn't use, so a stale name or SSR can't reach the sheet. Prices start
    // as the type's last purchase (they rarely change); the owner can still overtype them, and prices
    // they typed are kept: only blank ones, or the old type's untouched fill, are replaced.
    setType(t: string) {
      const e = this.entry
      if (e.type === t) return
      const old = lastPrices(this.history, e.type)
      const untouched =
        (!e.priceIdr && !e.priceUsd) ||
        (!!old && e.priceIdr === old.priceIdr && e.priceUsd === old.priceUsd)
      e.type = t
      e.name = ''
      e.ssr = ''
      e.month = ''
      e.platform = ''
      if (!untouched) return
      const prev = lastPrices(this.history, t)
      e.priceIdr = prev?.priceIdr ?? ''
      e.priceUsd = prev?.priceUsd ?? ''
    },

    async save(api: SheetsApi = sheetsApi) {
      const row = this.row
      if (!this.canSave || !row) return
      this.status = 'saving'
      this.error = null
      this.reread = false
      this.lastSaved = null
      try {
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [{ tab: SPENDING_TAB, rows: [row] }],
          'Spending',
        )
        // Clear the form before reloading, so a failed reload can't leave the row to be saved twice.
        // A repeat buy is common, so keep type, prices and platform, unless nothing is left to enter
        // (the monthly pass): then a stray second tap would log the purchase again.
        const { type, priceIdr, priceUsd } = this.entry
        const kept = { ...newEntry(), type, priceIdr, priceUsd, platform: this.platform }
        this.fresh = packageName(kept) ? newEntry() : kept
        this.entry = { ...this.fresh }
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
