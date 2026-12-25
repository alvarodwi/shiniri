import { defineStore } from 'pinia'

import { OVERCORE_TAB, EXTRA_TAB } from '@/config/sheets'
import { liveOn, readBanners } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { isAbnormal, ssrPool } from '@/services/nikke/nikkePool'
import { otherPool, toRows } from '@/services/other/otherRows'
import { checkOvercores } from '@/services/overcore/overcore'
import { writeTabsAtEnd } from '@/services/sheets/tabWriter'
import { sheetsApi } from '@/stores/authStore'
import { FREE_PULLS, GUARANTEED, OTHER_TYPES } from '@/types/other'
import type { OtherEntry } from '@/types/other'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): OtherEntry => ({
  date: gameDay(),
  sourceType: OTHER_TYPES[0],
  sourceInfo: '',
  rateUpName: '',
  gems: '',
  times: '',
  copies: '1',
  names: [],
  notes: '',
})

type State = {
  entry: OtherEntry
  nikkes: Nikke[]
  banners: Banner[]
  // Free Pulls, as on Event: show every rate-up, not only the ones live on the date.
  showAll: boolean
  // The rate-up filled in by the date, not by hand. It never counts as unsaved input.
  autoName: string
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  lastSaved: string | null
  remark: string | null
}

export const useOtherStore = defineStore('other', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    banners: [],
    showAll: false,
    autoName: '',
    status: 'idle',
    error: null,
    lastSaved: null,
    remark: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, { ...newEntry(), rateUpName: state.autoName }),
    rows: (state) => toRows(state.entry),
    pool: (state) => otherPool(state.nikkes),
    // Free Pulls ride an event banner, so the rate-up comes from Event's pool (no collaboration type
    // here, so no Abnormal), narrowed to the live banners as on Event.
    liveIds: (state) => new Set(liveOn(state.banners, state.entry.date).map((b) => b.resourceId)),
    eligible: (state) =>
      ssrPool(state.nikkes, { overspec: true, limited: true }).filter((n) => !isAbnormal(n)),
    locked(): boolean {
      return !this.showAll && this.eligible.some((n) => this.liveIds.has(n.resourceId))
    },
    rateUpPool(): Nikke[] {
      return this.locked
        ? this.eligible.filter(
            (n) => this.liveIds.has(n.resourceId) || n.name === this.entry.rateUpName,
          )
        : this.eligible
    },
    // A free pull gives any non-limited SSR, or the banner's own rate-up.
    hitPool: (state) =>
      ssrPool(state.nikkes, { overspec: true, limited: true }).filter(
        (n) => !n.limited || n.name === state.entry.rateUpName,
      ),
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
      this.autoName = ''
      this.showAll = false
    },
    // Runs on every visit to the page, so it must not undo a save in flight or a typed entry.
    async load(
      api: SheetsApi = sheetsApi,
      readBanner: () => Promise<Banner[]> = readBanners,
    ): Promise<boolean> {
      if (this.status === 'saving') return false
      this.status = 'loading'
      this.error = null
      try {
        this.nikkes = await readNikkes(api)
        this.banners = await readBanner() // never throws: no file is no lock
        this.autofill()
        this.status = 'idle'
        return true
      } catch (e) {
        this.nikkes = []
        this.status = 'error'
        this.error = (e as Error).message
        return false
      }
    },

    // Clears what the new type doesn't use, so it can't reach the sheet.
    setSourceType(t: string) {
      const e = this.entry
      e.sourceType = t
      if (t !== FREE_PULLS) {
        e.rateUpName = ''
        this.autoName = ''
        this.showAll = false
      } else e.sourceInfo = ''
      if (t !== GUARANTEED) {
        e.gems = ''
        e.times = ''
        e.names = e.names.slice(0, 1)
      }
      this.autofill()
      this.prune()
    },

    // Free Pulls only. With exactly one live banner the rate-up is filled in, unless a hand-picked one
    // is there. A fill from an earlier date is replaced (or cleared) when the date moves.
    autofill() {
      const e = this.entry
      if (e.sourceType !== FREE_PULLS || (e.rateUpName && e.rateUpName !== this.autoName)) return
      const live = this.rateUpPool.filter((n) => this.liveIds.has(n.resourceId))
      this.autoName = this.liveIds.size === 1 && live.length === 1 ? live[0].name : ''
      e.rateUpName = this.autoName
    },

    // A limited name only stays while it is the Free Pulls rate-up (blank for every other type), so a
    // stale one can't reach the sheet. It goes by the unit's flag, so an unloaded database wipes nothing.
    prune() {
      this.entry.names = this.entry.names.filter((name) => {
        const n = this.nikkes.find((x) => x.name === name)
        return !n || !n.limited || name === this.entry.rateUpName
      })
    },

    setRateUpName(name: string) {
      this.autoName = '' // picked by hand, even if it is the one the date would fill in
      this.entry.rateUpName = name
      this.prune()
    },

    setDate(date: string) {
      this.entry.date = date
      this.autofill()
      this.prune()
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
          from: 'Extra',
          detail: '',
          date: entry.date,
          // Welfare rows repeat one name once per copy; only Guaranteed SSR lists several names in one row.
          names: entry.sourceType === GUARANTEED ? entry.names : rows.map(() => entry.names[0]),
          nikkes: this.nikkes,
        })
        const { updatedRanges } = await writeTabsAtEnd(
          api,
          [
            { tab: EXTRA_TAB, rows },
            ...(oc.rows.length ? [{ tab: OVERCORE_TAB, rows: oc.rows }] : []),
          ],
          'Extra',
        )
        this.remark = oc.remark
        // Clear the form before reloading, so a failed reload can't leave the rows to be saved twice.
        this.entry = newEntry()
        this.autoName = ''
        this.showAll = false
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
