import { defineStore } from 'pinia'
import { ref } from 'vue'

import { buildHeatmap, READS, type Heatmap, type Kind } from '@/services/gachaHeatmap/heatmap'
import type { SheetsApi } from '@/services/google/sheetsApi'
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

// The Gacha Heatmap page: Pulls or Molds. Follows the report store's period; reads go through the shared facts loader,
// so a period change recomputes from the cache.
export const useGachaHeatmapStore = defineStore('gachaHeatmap', () => {
  const stats = useStatsStore()
  const report = useReportStore()
  const state = ref<HeatmapState>({ status: 'loading' })
  const view = ref<Kind>('pulls')

  // Reruns if the period or view changed while it was reading, so a slow read never shows a stale one.
  async function show(api: SheetsApi = sheetsApi, now: Date = new Date()) {
    state.value = { status: 'loading' }
    try {
      for (;;) {
        const chosen = report.period
        const shown = view.value
        const cols = await stats.load(api, { reads: READS })
        if (chosen !== report.period || shown !== view.value) continue
        const heatmap = buildHeatmap(
          cols,
          chosen === ALL_TIME ? ANY_PERIOD : `in ${chosen}`,
          gameDay(now),
          shown,
        )
        state.value = heatmap.days.length ? { status: 'ready', heatmap } : { status: 'empty' }
        return
      }
    } catch (e) {
      state.value = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  return { state, view, show }
})
