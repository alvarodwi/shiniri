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

// The Stats report. Opening a page reads its group anew; a period change recomputes it from the columns
// of that visit.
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
    let state: GroupState
    try {
      state = await compute(def, api, now)
    } catch (e) {
      state = { status: 'error', error: e instanceof Error ? e.message : String(e) }
    }
    if (groups.value[id]) groups.value[id] = state // unless its page was left meanwhile
  }

  // A page of the report opens on this group; the others are read when theirs opens.
  function open(id: string, api?: SheetsApi, now?: Date) {
    stats.startVisit()
    groups.value = {}
    return show(id, api, now)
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
    // The figures of the old period go at once: another group may be read first.
    for (const [id] of loaded) groups.value[id] = { status: 'loading' }
    await Promise.all(loaded.map(([id]) => queued(() => settle(id, api, now))))
  }

  return { period, groups, open, show, setPeriod }
})
