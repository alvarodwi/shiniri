import { defineStore } from 'pinia'

import { readBanners } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'

export const useBannersStore = defineStore('banners', {
  state: () => ({
    banners: [] as Banner[],
    status: 'idle' as 'idle' | 'loading',
  }),

  actions: {
    // Read-only; banners.json ships with the site.
    async load() {
      if (this.status === 'loading') return
      this.status = 'loading'
      this.banners = await readBanners() // never throws: no banners.json is no banners
      this.status = 'idle'
    },
  },
})
