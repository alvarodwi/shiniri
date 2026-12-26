import { defineStore } from 'pinia'

import { EVENT_TAB } from '@/config/sheets'
import { liveOn, readBanners } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'
import { bannerTypeOf, canDrop } from '@/services/event/eventPool'
import { toRow } from '@/services/event/eventRows'
import { pulls } from '@/services/gacha/pulls'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { readMileages } from '@/services/mileage/mileage'
import type { Mileage } from '@/services/mileage/mileage'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { sheetsApi } from '@/stores/authStore'
import { loadForm, saveForm } from '@/stores/pullForm'
import { RATE_UP_TYPES } from '@/types/event'
import type { EventEntry } from '@/types/event'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): EventEntry => ({
  date: gameDay(),
  rateUpName: '',
  rateUpType: RATE_UP_TYPES[0],
  gems: '',
  tix: '',
  names: [],
  notes: '',
})

const typeFor = (nikkes: Nikke[], name: string) => bannerTypeOf(nikkes.find((n) => n.name === name))

type State = {
  entry: EventEntry
  nikkes: Nikke[]
  banners: Banner[]
  // Show the whole pool, not only the rate-ups live on the date.
  showAll: boolean
  // The rate-up filled in by the date, not by hand. It never counts as unsaved input.
  autoName: string
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  reread: boolean
  seen: number
  lastSaved: string | null
  remark: string | null
  // The gold mileage balance before this entry; null when unknown.
  mileage: Mileage | null
  // The gem and advanced voucher balances before this entry; null when unknown.
  gems: Mileage | null
  tix: Mileage | null
}

export const useEventStore = defineStore('event', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    banners: [],
    showAll: false,
    autoName: '',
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
    isDirty: (state) =>
      isEntryDirty(state.entry, {
        ...newEntry(),
        rateUpName: state.autoName,
        rateUpType: typeFor(state.nikkes, state.autoName),
      }),
    row: (state) => toRow(state.entry),
    // The NIKKEs whose banner runs on the entry date.
    liveIds: (state) => new Set(liveOn(state.banners, state.entry.date).map((b) => b.resourceId)),
    // Every SSR; the pick decides the banner type, so none waits on it.
    eligible(): Nikke[] {
      return ssrPool(this.nikkes, { overspec: true, limited: true })
    },
    // A live banner narrows the picker, unless showAll or the live NIKKE isn't an SSR here: an empty
    // picker would be no help.
    locked(): boolean {
      return !this.showAll && this.eligible.some((n) => this.liveIds.has(n.resourceId))
    },
    // The rate-up choices. The one already picked stays, so a date change never wipes it.
    pool(): Nikke[] {
      return this.locked
        ? this.eligible.filter(
            (n) => this.liveIds.has(n.resourceId) || n.name === this.entry.rateUpName,
          )
        : this.eligible
    },
    listPool: (state) =>
      ssrPool(state.nikkes, { overspec: true, limited: true }).filter((n) =>
        canDrop(n, state.entry),
      ),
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
      this.autoName = ''
      this.showAll = false
    },
    async load(
      api: SheetsApi = sheetsApi,
      readBanner: () => Promise<Banner[]> = readBanners,
    ): Promise<boolean> {
      return loadForm(this, api, async () => {
        // The preview is a nicety: a failed read hides it and never blocks Save.
        const read = await readMileages(api).catch(() => null)
        this.mileage = read?.gold ?? null
        this.gems = read?.gems ?? null
        this.tix = read?.advVouchers ?? null
        this.banners = await readBanner() // never throws: no file is no lock
        this.autofill()
      })
    },

    // Picks the banner can't give are removed, so a stale one can't reach the sheet. It goes by the
    // unit's own flags, not pool membership, so an unloaded database never wipes names.
    prune() {
      this.entry.names = this.entry.names.filter((name) => {
        const n = this.nikkes.find((x) => x.name === name)
        return !n || canDrop(n, this.entry)
      })
    },

    // With exactly one live banner the rate-up is filled in, unless a hand-picked one is there. A fill
    // from an earlier date is replaced (or cleared) when the date moves. Only a new rate-up resets the
    // banner type, so a type set by hand survives a date edit within the same banner.
    autofill() {
      const e = this.entry
      if (e.rateUpName && e.rateUpName !== this.autoName) return
      const live = this.pool.filter((n) => this.liveIds.has(n.resourceId))
      this.autoName = this.liveIds.size === 1 && live.length === 1 ? live[0].name : ''
      if (e.rateUpName === this.autoName) return
      e.rateUpName = this.autoName
      e.rateUpType = typeFor(this.nikkes, e.rateUpName)
    },

    // A hand override for a banner the rules don't know; it stays until the rate-up changes.
    setRateUpType(type: string) {
      this.entry.rateUpType = type
      this.autofill()
      this.prune()
    },

    setRateUpName(name: string) {
      this.autoName = '' // picked by hand, even if it is the one the date would fill in
      this.entry.rateUpName = name
      this.entry.rateUpType = typeFor(this.nikkes, name)
      this.prune()
    },

    setDate(date: string) {
      this.entry.date = date
      this.autofill()
      this.prune()
    },

    add(name: string) {
      this.entry.names.push(name)
    },

    removeAt(i: number) {
      this.entry.names.splice(i, 1)
    },

    async save(api: SheetsApi = sheetsApi) {
      await saveForm(this, api, {
        tab: EVENT_TAB,
        from: 'Event',
        date: this.entry.date,
        names: this.entry.names,
        rows: this.row && [this.row],
      })
    },
  },
})
