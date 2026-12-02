import { defineStore } from 'pinia'

import { readBanners } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'
import { readCostumes } from '@/services/costume/costumeDatabase'
import type { Costume } from '@/services/costume/costumeDatabase'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { sheetsApi } from '@/stores/authStore'

export const useBannersStore = defineStore('banners', {
  state: () => ({
    banners: [] as Banner[],
    costumes: [] as Costume[],
    status: 'idle' as 'idle' | 'loading',
    // Only the costume read can fail: no banners.json is no banners, and the cards fall back to icons.
    error: null as string | null,
  }),

  actions: {
    // Read-only; banners.json ships with the site and the sheet is the only copy of the costumes.
    async load(api: SheetsApi = sheetsApi) {
      if (this.status === 'loading') return
      this.status = 'loading'
      this.error = null
      try {
        this.banners = await readBanners()
        this.costumes = await readCostumes(api)
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.status = 'idle'
      }
    },
  },
})
