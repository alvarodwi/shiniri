import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { SheetsApi } from '@/services/google/sheetsApi'
import { MissingHeader, memoRanges, readTabs } from '@/services/sheets/tabReader'
import { FACTS } from '@/services/stats/facts'
import type { Breakdown, Fact, Values } from '@/services/stats/facts'
import { rollValues } from '@/services/stats/roll'
import { cachedSheetsApi, readCache } from '@/stores/authStore'
import { gameDay } from '@/utils/gameDay'

// options: each filter's real options; pending: filters not all chosen yet, so no answer.
type Options = Record<string, string[]>
export type Card =
  | { status: 'idle' }
  | { status: 'loading'; fact: Fact; values: Values }
  | { status: 'pending'; fact: Fact; values: Values; options: Options }
  | {
      status: 'ready'
      fact: Fact
      values: Values
      options: Options
      answer: string
      breakdown: Breakdown
    }
  | { status: 'empty'; fact: Fact; values: Values; options: Options }
  | { status: 'error'; fact: Fact; values: Values; error: string }

export const useStatsStore = defineStore('stats', () => {
  const card = ref<Card>({ status: 'idle' })
  // In-memory for one visit to a Stats page, above the IndexedDB read cache: one read per header row
  // and column. The read cache forgets a tab after a save or a refresh, so each visit starts anew.
  let memo = memoRanges()
  const startVisit = () => void (memo = memoRanges())
  async function load(api: SheetsApi, fact: Pick<Fact, 'reads'>) {
    try {
      return await readTabs(api, fact.reads, memo)
    } catch (e) {
      if (e instanceof MissingHeader) {
        startVisit()
        await readCache.dropTabs([e.tab])
      }
      throw e
    }
  }

  // Kept so Retry on a failed roll picks again instead of landing on a pending card.
  let lastPick: ((options: Options) => Values) | undefined
  // Counts the cards asked for, so a slow read never replaces a newer card or fills a page already left.
  let turn = 0

  // chooseValues: values to use once the options are known (random); else the given ones.
  async function show(
    fact: Fact,
    api: SheetsApi = cachedSheetsApi,
    values: Values = {},
    chooseValues?: (options: Options) => Values,
    now: Date = new Date(),
  ) {
    lastPick = chooseValues
    const mine = ++turn
    card.value = { status: 'loading', fact, values }
    try {
      const cols = await load(api, fact)
      if (mine !== turn) return
      const options: Options = {}
      for (const f of fact.filters ?? [])
        options[f.id] = typeof f.options === 'function' ? f.options(cols) : f.options
      const chosen = chooseValues ? chooseValues(options) : values
      const allFiltersChosen = (fact.filters ?? []).every((f) => chosen[f.id] !== undefined)
      if (!allFiltersChosen)
        return (card.value = { status: 'pending', fact, values: chosen, options })
      const { answer, breakdown } = fact.compute(cols, chosen, gameDay(now))
      card.value =
        answer === null
          ? { status: 'empty', fact, values: chosen, options }
          : { status: 'ready', fact, values: chosen, options, answer, breakdown }
    } catch (e) {
      if (mine !== turn) return
      card.value = {
        status: 'error',
        fact,
        values,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }

  function retry(api?: SheetsApi, now?: Date) {
    if (card.value.status !== 'error') return
    startVisit()
    return show(card.value.fact, api, card.value.values, lastPick, now)
  }

  // Recomputes from the cached tab: no new read.
  function setFilter(id: string, value: string, api?: SheetsApi, now?: Date) {
    if (card.value.status === 'idle') return
    const { fact, values } = card.value
    return show(fact, api, { ...values, [id]: value }, undefined, now)
  }

  // Random draws every filter from its real options and never re-rolls on 0 or an empty card.
  async function roll(api?: SheetsApi, facts: Fact[] = FACTS, random = Math.random, now?: Date) {
    const fact = facts[Math.floor(random() * facts.length)]
    if (fact) await show(fact, api, {}, (options) => rollValues(options, random), now)
  }

  // The same fact with every filter drawn again from its real options.
  function rollFilters(api?: SheetsApi, random = Math.random, now?: Date) {
    if (card.value.status === 'idle') return
    return show(card.value.fact, api, {}, (options) => rollValues(options, random), now)
  }

  // Back to a blank page.
  function reset() {
    card.value = { status: 'idle' }
    lastPick = undefined
    turn++
  }

  return { card, startVisit, load, show, retry, setFilter, roll, rollFilters, reset }
})
