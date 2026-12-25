import { defineStore } from 'pinia'

import { OVERCORE_TAB, MOLD_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import {
  MOLD_FAMILIES,
  SHARD_READS,
  SHARDS_PER_PERFECT,
  hqShards,
  hqShardsOf,
  isTowerShardKey,
  moldPool,
  moldType,
  toRow,
  towerShardsOf,
} from '@/services/molds/moldRows'
import type { TowerShardKey } from '@/services/molds/moldRows'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { checkOvercores } from '@/services/overcore/overcore'
import { readTabs } from '@/services/sheets/tabReader'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import type { MoldsEntry, MoldType } from '@/types/molds'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): MoldsEntry => ({
  date: gameDay(),
  moldType: moldType(MOLD_FAMILIES[0], false)!, // the first family in the picker, Normal
  amount: '',
  names: [],
  notes: '',
})

type State = {
  entry: MoldsEntry
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  lastSaved: string | null
  remark: string | null
  // HQ Perfect shards held before this entry; null when unread or the read failed.
  shards: number | null
  // Tower mold shards held before this entry, per mold type; null when unread or a read failed.
  towerShards: Record<TowerShardKey, number> | null
}

export const useMoldsStore = defineStore('molds', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    status: 'idle',
    error: null,
    lastSaved: null,
    remark: null,
    shards: null,
    towerShards: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, newEntry()),
    row: (state) => toRow(state.entry),
    pool: (state) => (state.entry.moldType ? moldPool(state.nikkes, state.entry.moldType) : []),
    // Shards after this entry: each HQ Mold bust adds 12, each HQ Perfect Mold opened takes 50.
    // Null for any other mold or an invalid amount.
    shardsAfter(state): number | null {
      const amount = state.entry.amount.trim()
      const type = state.entry.moldType
      if (state.shards === null || !/^\d+$/.test(amount)) return null
      if (type === 'HQ Perfect Mold') return state.shards + hqShards(0, Number(amount))
      if (type !== 'HQ Mold') return null
      return state.shards + hqShards(Math.max(Number(amount) - state.entry.names.length, 0), 0)
    },
    // The picked tower mold's shards before and after this entry (50 per mold opened), else null.
    tower(state): { before: number; after: number } | null {
      const type = state.entry.moldType
      const amount = state.entry.amount.trim()
      if (!state.towerShards || !isTowerShardKey(type) || !/^\d+$/.test(amount)) return null
      const before = state.towerShards[type]
      return { before, after: before - Number(amount) * SHARDS_PER_PERFECT }
    },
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
        const [mold, profile] = await Promise.allSettled(SHARD_READS.map((r) => readTabs(api, [r])))
        this.shards = mold.status === 'fulfilled' ? hqShardsOf(mold.value.Mold) : null
        this.towerShards =
          mold.status === 'fulfilled' && profile.status === 'fulfilled'
            ? towerShardsOf(mold.value.Mold, profile.value.Profile)
            : null
        this.status = 'idle'
        return true
      } catch (e) {
        this.nikkes = []
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    setMoldType(t: MoldType) {
      this.entry.moldType = t
      const pool = new Set(this.pool.map((n) => n.name))
      this.entry.names = this.entry.names.filter((n) => pool.has(n))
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
          from: 'Mold',
          detail: entry.moldType,
          date: entry.date,
          names: entry.names,
          nikkes: this.nikkes,
        })
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [
            { tab: MOLD_TAB, rows: [row] },
            ...(oc.rows.length ? [{ tab: OVERCORE_TAB, rows: oc.rows }] : []),
          ],
          'Mold',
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
