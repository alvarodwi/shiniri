import { defineStore } from 'pinia'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { readUnionRaid } from '@/services/unionRaid/unionView'
import type { SeasonRow, UnionHit } from '@/services/unionRaid/unionView'
import { cachedSheetsApi } from '@/stores/authStore'

type State = {
  hits: UnionHit[]
  seasons: SeasonRow[]
  nikkes: Nikke[]
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string | null
}

// One read per session (the cli writes a season once, after it locks); a failed read can be retried.
export const useUnionRaidStore = defineStore('unionRaid', {
  state: (): State => ({
    hits: [],
    seasons: [],
    nikkes: [],
    status: 'idle',
    error: null,
  }),
  actions: {
    async load(api: SheetsApi = cachedSheetsApi) {
      if (this.status === 'loading' || this.status === 'ready') return
      this.status = 'loading'
      this.error = null
      try {
        const [union, nikkes] = await Promise.all([readUnionRaid(api), readNikkes(api)])
        this.hits = union.hits
        this.seasons = union.seasons
        this.nikkes = nikkes
        this.status = 'ready'
      } catch (e) {
        this.status = 'error'
        this.error = (e as Error).message
      }
    },
  },
})
