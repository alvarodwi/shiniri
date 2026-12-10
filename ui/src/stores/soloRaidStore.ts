import { defineStore } from 'pinia'

import { SOLO_RAID_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readColumnA, writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { nextSeason, pastBosses, toRecords, toRow } from '@/services/soloRaid/soloRaidRows'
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

export const useSoloRaidStore = defineStore('soloRaid', {
  state: () => ({
    entry: newEntry(null),
    bosses: [] as string[],
    records: [] as SoloRecord[],
    status: 'idle' as 'idle' | 'loading' | 'saving' | 'saved' | 'error',
    error: null as string | null,
    lastSaved: null as string | null,
  }),

  getters: {
    row: (state) => toRow(state.entry),
    // The season is loaded from the sheet, so it is the baseline, not input.
    isDirty: (state) =>
      isEntryDirty(state.entry, newEntry(state.entry.season, state.entry.rankMode)),
    canSave(): boolean {
      return this.row !== null && this.status !== 'loading' && this.status !== 'saving'
    },
  },

  actions: {
    // Runs on every visit to the page, so it must not undo a save in flight. The season is never
    // typed: it is always the last logged one + 1, null when column A's last value isn't a number.
    async load(api: SheetsApi = sheetsApi): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      try {
        const rows = await api.getValues(SOLO_RAID_TAB.spreadsheetId, `'${SOLO_RAID_TAB.tab}'!A:G`)
        const col = (i: number) => rows.map((r) => String(r[i] ?? ''))
        this.entry.season = nextSeason(col(0))
        this.bosses = pastBosses(col(2))
        this.records = toRecords(rows)
        this.status = 'idle'
        return true
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    discard() {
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
        if (isLogged(await readColumnA(api, SOLO_RAID_TAB), season))
          throw new Error(`Season ${season} is already logged.`)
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
