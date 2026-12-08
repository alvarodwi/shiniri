import { defineStore } from 'pinia'

import { getToken, hasFreshToken, signOut } from '@/services/google/auth'
import { createReadCache, idbStore, memoryStore, tabOf } from '@/services/google/readCache'
import { createSheetsApi } from '@/services/google/sheetsApi'
import type { SheetsApi } from '@/services/google/sheetsApi'

let impl: SheetsApi = createSheetsApi(getToken)

// Stores default to this object, so swapping `impl` (mock mode) reroutes every read and write.
export const sheetsApi: SheetsApi = {
  getValues: (...args) => impl.getValues(...args),
  batchGetValues: (id, ranges, render) =>
    impl.batchGetValues
      ? impl.batchGetValues(id, ranges, render)
      : Promise.all(ranges.map((r) => impl.getValues(id, r, render))),
  // A save drops the cached reads of every tab it wrote, its AuditLog included.
  async batchUpdateValues(...args) {
    const res = await impl.batchUpdateValues(...args)
    await readCache.dropTabs(res.updatedRanges.map(tabOf))
    return res
  },
  ensureRows: (...args) => impl.ensureRows(...args),
}

// The disposable read cache (ADR 0018). Read-only pages take `cachedSheetsApi`; anything that
// decides a write keeps `sheetsApi`.
export const readCache = createReadCache(
  sheetsApi,
  __MOCK__ || typeof indexedDB === 'undefined' ? memoryStore() : idbStore(),
  __APP_VERSION__,
)
export const cachedSheetsApi: SheetsApi = readCache.api

export function useSheetsApi(api: SheetsApi): void {
  impl = api
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    signedIn: __MOCK__ || hasFreshToken(),
    busy: false,
    error: null as string | null,
  }),

  actions: {
    async signIn() {
      if (__MOCK__) {
        this.signedIn = true
        return
      }
      this.busy = true
      this.error = null
      try {
        await getToken({ forceRefresh: true })
        this.signedIn = true
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.busy = false
      }
    },

    async signOut() {
      this.signedIn = false
      await readCache.clear()
      if (__MOCK__) return
      signOut()
      // Ends the Access session; the next load goes through the Access login again.
      location.assign('/cdn-cgi/access/logout')
    },
  },
})
