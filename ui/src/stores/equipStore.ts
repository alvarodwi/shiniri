import { defineStore } from 'pinia'

import { readEquipCompare } from '@/services/equip/equipCompare'
import type { EquipRow } from '@/services/equip/equipCompare'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { cachedSheetsApi } from '@/stores/authStore'

type State = {
  rows: EquipRow[]
  status: 'idle' | 'loading'
  error: string | null
  loaded: boolean
}

export const useEquipStore = defineStore('equip', {
  state: (): State => ({
    rows: [],
    status: 'idle',
    error: null,
    loaded: false,
  }),

  actions: {
    // Read-only; the sheet formula is the only copy.
    async load(api: SheetsApi = cachedSheetsApi) {
      if (this.status === 'loading') return
      this.status = 'loading'
      this.error = null
      try {
        this.rows = await readEquipCompare(api)
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.loaded = true
        this.status = 'idle'
      }
    },
  },
})
