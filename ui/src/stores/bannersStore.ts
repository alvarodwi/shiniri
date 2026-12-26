import { defineStore } from 'pinia'

import { fetchBanners } from '@/services/banner/banners'
import type { Banner } from '@/services/banner/banners'

type State = {
  // Null until a read worked, so "none" and "not known yet" never look the same.
  banners: Banner[] | null
  status: 'idle' | 'loading'
  error: string | null
}

export const useBannersStore = defineStore('banners', {
  state: (): State => ({
    banners: null,
    status: 'idle',
    error: null,
  }),

  actions: {
    // Read-only; banners.json ships with the site. A failed read keeps the banners on show.
    async load() {
      if (this.status === 'loading') return
      this.status = 'loading'
      this.error = null
      try {
        this.banners = await fetchBanners()
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.status = 'idle'
      }
    },
  },
})
