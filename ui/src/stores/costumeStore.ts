import { defineStore } from 'pinia'

import { readCostumes } from '@/services/costume/costumeDatabase'
import type { Costume } from '@/services/costume/costumeDatabase'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { cachedSheetsApi } from '@/stores/authStore'

type State = {
  costumes: Costume[]
  status: 'idle' | 'loading'
  error: string | null
}

export const useCostumeStore = defineStore('costume', {
  state: (): State => ({
    costumes: [],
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
        this.costumes = await readCostumes(api)
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.status = 'idle'
      }
    },
  },
})
