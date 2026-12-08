import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { GROUPS, HERO } from '@/services/report'
import { ALL_TIME, computeGroup, isNothing } from '@/services/report/engine'
import type { BlockResult, GroupDef } from '@/services/report/types'
import { cachedSheetsApi } from '@/stores/authStore'
import { useStatsStore } from '@/stores/statsStore'
import { gameDay } from '@/utils/gameDay'

export type GroupState =
  | { status: 'loading' }
  | { status: 'ready'; blocks: BlockResult[] }
  | { status: 'empty' }
  | { status: 'error'; error: string }

const currentYear = () => gameDay(new Date()).slice(0, 4)

const DEFS: GroupDef[] = [HERO, ...GROUPS]

// The Stats report. A group loads when the page asks for it (it nears the viewport), stays loaded,
// and is recomputed from the cached columns when the period changes. Not kept between visits.
export const useReportStore = defineStore('report', () => {
  const stats = useStatsStore()
  const period = ref(currentYear())
  const groups = ref<Record<string, GroupState>>({})

  // Reruns if the period changed while it was reading, so a slow read never shows a stale period.
  async function compute(def: GroupDef, api: SheetsApi, now: Date): Promise<GroupState> {
    for (;;) {
      const chosen = period.value
      const blocks = await computeGroup(
        def,
        stats.load,
        api,
        chosen === ALL_TIME ? undefined : chosen,
        gameDay(now),
      )
      if (chosen !== period.value) continue
      return isNothing(blocks) ? { status: 'empty' } : { status: 'ready', blocks }
    }
  }

  // One group reads at a time: Sheets rate-limits per minute, and a group is many column reads.
  let tail: Promise<unknown> = Promise.resolve()
  const queued = <T>(job: () => Promise<T>) => {
    const run = tail.then(job)
    tail = run.catch(() => undefined)
    return run
  }

  async function settle(id: string, api: SheetsApi, now: Date) {
    const def = DEFS.find((g) => g.id === id)!
    try {
      groups.value[id] = await compute(def, api, now)
    } catch (e) {
      groups.value[id] = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
  }

  // No-op while loading or once loaded; an errored group loads again (Retry).
  async function show(id: string, api: SheetsApi = cachedSheetsApi, now: Date = new Date()) {
    const status = groups.value[id]?.status
    if (status && status !== 'error') return
    groups.value[id] = { status: 'loading' }
    await queued(() => settle(id, api, now))
  }

  async function setPeriod(next: string, api: SheetsApi = cachedSheetsApi, now: Date = new Date()) {
    period.value = next
    const loaded = Object.entries(groups.value).filter(
      ([, s]) => s.status === 'ready' || s.status === 'empty',
    )
    await Promise.all(loaded.map(([id]) => queued(() => settle(id, api, now))))
  }

  function reset() {
    groups.value = {}
    period.value = currentYear()
  }

  return { period, groups, show, setPeriod, reset }
})
