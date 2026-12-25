import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { RECAP_READS, recap } from '@/services/recap/recap'
import type { Recap } from '@/services/recap/recap'
import { cachedSheetsApi } from '@/stores/authStore'
import { useStatsStore } from '@/stores/statsStore'

export type RecapState =
  | { status: 'loading' }
  | { status: 'ready'; recap: Recap }
  | { status: 'error'; error: string }

// The Recap page. Reads through the Facts loader (shared cache), computed fresh on every visit.
export const useRecapStore = defineStore('recap', () => {
  const stats = useStatsStore()
  const state = ref<RecapState>({ status: 'loading' })

  async function load(api: SheetsApi = cachedSheetsApi) {
    state.value = { status: 'loading' }
    try {
      state.value = { status: 'ready', recap: recap(await stats.load(api, { reads: RECAP_READS })) }
    } catch (e) {
      state.value = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  return { state, load }
})
