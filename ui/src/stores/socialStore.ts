import { defineStore } from 'pinia'

import { SOCIAL_TAB } from '@/config/sheets'
import type { SheetsApi } from '@/services/google/sheetsApi'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { ssrPool } from '@/services/nikke/nikkePool'
import { toRow } from '@/services/social/socialRows'
import { sheetsApi } from '@/stores/authStore'
import { loadForm, saveForm } from '@/stores/pullForm'
import type { SocialEntry } from '@/types/social'
import { isEntryDirty } from '@/utils/dirty'
import { gameDay } from '@/utils/gameDay'

const newEntry = (): SocialEntry => ({ date: gameDay(), times: '', names: [], notes: '' })

type State = {
  entry: SocialEntry
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'saving' | 'saved' | 'error'
  error: string | null
  reread: boolean
  seen: number
  lastSaved: string | null
  remark: string | null
}

export const useSocialStore = defineStore('social', {
  state: (): State => ({
    entry: newEntry(),
    nikkes: [],
    status: 'idle',
    error: null,
    reread: false,
    seen: 0,
    lastSaved: null,
    remark: null,
  }),

  getters: {
    isDirty: (state) => isEntryDirty(state.entry, newEntry()),
    row: (state) => toRow(state.entry),
    // totalSsr counts SSRs only. Limited and overspec ones never come out of a social pull.
    ssrNikkes: (state) => ssrPool(state.nikkes, { overspec: false, limited: false }),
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
      return loadForm(this, api)
    },

    add(name: string) {
      this.entry.names.push(name)
    },

    removeAt(i: number) {
      this.entry.names.splice(i, 1)
    },

    async save(api: SheetsApi = sheetsApi) {
      await saveForm(this, api, {
        tab: SOCIAL_TAB,
        from: 'Social',
        date: this.entry.date,
        names: this.entry.names,
        rows: this.row && [this.row],
      })
    },
  },
})
