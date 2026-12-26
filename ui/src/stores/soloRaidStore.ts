import { defineStore } from 'pinia'

import { SOLO_RAID_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readTabs } from '@/services/sheets/tabReader'
import { readColumnA, writeTabsAtEnd } from '@/services/sheets/tabWriter'
import {
  SOLO_RAID_READ,
  nextSeason,
  pastBosses,
  toRecords,
  toRow,
} from '@/services/soloRaid/soloRaidRows'
import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'
import { sheetsApi } from '@/stores/authStore'
import type { RaidEntry, RankMode, Weakness } from '@/types/soloRaid'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (season: number | null, rankMode: RankMode = 'percent'): RaidEntry => ({
  season,
  date: gameDay(),
  boss: '',
  weakness: null,
  damage: '',
  rankMode,
  rank: '',
  comments: '',
})

const isLogged = (colA: string[], season: number) =>
  colA.slice(1).some((v) => v.trim() === String(season))

type State = {
  entry: RaidEntry
  bosses: string[]
  records: SoloRecord[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  // Reading the sheet again is the way on: the last read failed, or the season was refused.
  reread: boolean
  refused: boolean
  lastSaved: string | null
}

export const useSoloRaidStore = defineStore('soloRaid', {
  state: (): State => ({
    entry: newEntry(null),
    bosses: [],
    records: [],
    status: 'idle',
    error: null,
    reread: false,
    refused: false,
    lastSaved: null,
  }),

  getters: {
    row: (state) => toRow(state.entry),
    // The season is loaded from the sheet, so it is the baseline, not input.
    isDirty: (state) =>
      isEntryDirty(state.entry, newEntry(state.entry.season, state.entry.rankMode)),
    canSave(): boolean {
      return (
        this.row !== null && !this.reread && this.status !== 'loading' && this.status !== 'saving'
      )
    },
  },

  actions: {
    // Runs on every visit to the page, so it must not undo a save in flight. The season is never
    // typed: it is always the last logged one + 1, null when column A's last value isn't a number.
    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      this.reread = this.refused = false
      try {
        const t = (await readTabs(api, [SOLO_RAID_READ]))[SOLO_RAID_TAB.tab]
        this.entry.season = nextSeason(t)
        this.bosses = pastBosses(t)
        this.records = toRecords(t)
        this.status = 'idle'
        return true
      } catch (e) {
        this.status = 'error'
        this.reread = true
        this.error = (e as Error).message
        return false
      }
    },

    // The error of a save goes with its entry; that of a failed read stays.
    discard() {
      if (this.status === 'error' && (!this.reread || this.refused)) {
        this.status = 'idle'
        this.error = null
        this.reread = this.refused = false
      }
      this.entry = newEntry(this.entry.season, this.entry.rankMode)
    },

    setWeakness(w: Weakness) {
      this.entry.weakness = w
    },

    setRankMode(m: RankMode) {
      this.entry.rankMode = m
    },

    async save(api: SheetsApi = sheetsApi) {
      const row = this.row
      if (!this.canSave || !row) return
      this.status = 'saving'
      this.error = null
      this.lastSaved = null
      try {
        // Re-read at save time: another device, or an earlier save, may have logged this season.
        const season = this.entry.season as number
        if (isLogged(await readColumnA(api, SOLO_RAID_TAB), season)) {
          this.reread = this.refused = true
          throw new Error(`Season ${season} is already logged.`)
        }
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [{ tab: SOLO_RAID_TAB, rows: [row] }],
          'SoloRaid',
        )
        // Clear the form before reloading, so a failed reload can't leave the row to be saved twice.
        this.entry = newEntry(null, this.entry.rankMode)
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
