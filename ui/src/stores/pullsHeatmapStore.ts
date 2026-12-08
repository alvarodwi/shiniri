import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { buildHeatmap, READS, type Heatmap } from '@/services/pullsHeatmap/heatmap'
import { ALL_TIME } from '@/services/report/engine'
import { ANY_PERIOD } from '@/services/stats/ranges'
import { sheetsApi } from '@/stores/authStore'
import { useReportStore } from '@/stores/reportStore'
import { useStatsStore } from '@/stores/statsStore'
import { gameDay } from '@/utils/gameDay'

export type HeatmapState =
  | { status: 'loading' }
  | { status: 'ready'; heatmap: Heatmap }
  | { status: 'empty' }
  | { status: 'error'; error: string }

// The Pull Heatmap page. Follows the report store's period; reads go through the shared facts loader,
// so a period change recomputes from the cache.
export const usePullsHeatmapStore = defineStore('pullsHeatmap', () => {
  const stats = useStatsStore()
  const report = useReportStore()
  const state = ref<HeatmapState>({ status: 'loading' })

  // Reruns if the period changed while it was reading, so a slow read never shows a stale period.
  async function show(api: SheetsApi = sheetsApi, now: Date = new Date()) {
    state.value = { status: 'loading' }
    try {
      for (;;) {
        const chosen = report.period
        const cols = await stats.load(api, { reads: READS })
        if (chosen !== report.period) continue
        const heatmap = buildHeatmap(
          cols,
          chosen === ALL_TIME ? ANY_PERIOD : `in ${chosen}`,
          gameDay(now),
        )
        state.value = heatmap.days.length ? { status: 'ready', heatmap } : { status: 'empty' }
        return
      }
    } catch (e) {
      state.value = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  return { state, show }
})
