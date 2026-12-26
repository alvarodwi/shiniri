import { defineStore } from 'pinia'
import { ref } from 'vue'

import { ALL, buildHeatmap, READS, type Heatmap, type Kind } from '@/services/gachaHeatmap/heatmap'
import type { SheetsApi } from '@/services/google/sheetsApi'
import { ANY_PERIOD } from '@/services/stats/ranges'
import { cachedSheetsApi } from '@/stores/authStore'
import { useStatsStore } from '@/stores/statsStore'
import { gameDay } from '@/utils/gameDay'

export type HeatmapState =
  | { status: 'loading' }
  | { status: 'ready'; heatmap: Heatmap }
  | { status: 'empty' }
  | { status: 'error'; error: string }

// The Gacha Heatmap page: Pulls or Molds. Always all time; reads go through the shared facts loader,
// so a view or filter change recomputes from the cache.
export const useGachaHeatmapStore = defineStore('gachaHeatmap', () => {
  const stats = useStatsStore()
  const state = ref<HeatmapState>({ status: 'loading' })
  const view = ref<Kind>('pulls')
  // Source (Pulls) or mold group (Molds); `pick` in the page resets it when the view changes.
  const filter = ref(ALL)

  // Reruns if the view or filter changed while it was reading, so a slow read never shows a stale one.
  async function show(api: SheetsApi = cachedSheetsApi, now: Date = new Date()) {
    state.value = { status: 'loading' }
    try {
      for (;;) {
        const shown = view.value
        const narrowed = filter.value
        const cols = await stats.load(api, { reads: READS })
        if (shown !== view.value || narrowed !== filter.value) continue
        const heatmap = buildHeatmap(cols, ANY_PERIOD, gameDay(now), shown, narrowed)
        state.value = heatmap.days.length ? { status: 'ready', heatmap } : { status: 'empty' }
        return
      }
    } catch (e) {
      state.value = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  // The page opens, or tries again: read anew.
  function open(api?: SheetsApi, now?: Date) {
    stats.startVisit()
    return show(api, now)
  }

  return { state, view, filter, open, show }
})
