import { defineStore } from 'pinia'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { cachedSheetsApi } from '@/stores/authStore'

type State = {
  nikkes: Nikke[]
  status: 'idle' | 'loading'
  error: string | null
}

export const useNikkeStore = defineStore('nikke', {
  state: (): State => ({
    nikkes: [],
    status: 'idle',
    error: null,
  }),

  actions: {
    // Read-only; the sheet is the only copy.
    async load(api: SheetsApi = cachedSheetsApi) {
      if (this.status === 'loading') return
      this.status = 'loading'
      this.error = null
      try {
        this.nikkes = await readNikkes(api)
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.status = 'idle'
      }
    },
  },
})
