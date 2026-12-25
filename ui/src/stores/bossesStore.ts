import { defineStore } from 'pinia'

import { readBosses } from '@/services/bosses/bosses'
import type { BossLookup } from '@/services/bosses/bosses'

type State = {
  lookup: BossLookup
  status: 'idle' | 'loading' | 'loaded'
}

export const useBossesStore = defineStore('bosses', {
  state: (): State => ({
    lookup: {},
    status: 'idle',
  }),

  actions: {
    // Once per session; bosses.json ships with the site.
    async load() {
      if (this.status !== 'idle') return
      this.status = 'loading'
      this.lookup = await readBosses() // never throws: no bosses.json is every boss as its initial
      this.status = 'loaded'
    },
  },
})
