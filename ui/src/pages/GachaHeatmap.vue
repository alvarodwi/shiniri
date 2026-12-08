<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import PeriodPicker from '@/components/report/PeriodPicker.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  cellTone,
  MONTHS,
  WEEKDAYS,
  LIMITS,
  type Kind,
  weekdayOf,
  type Day,
  type Grid,
} from '@/services/gachaHeatmap/heatmap'
import { useGachaHeatmapStore } from '@/stores/gachaHeatmapStore'
import { useReportStore } from '@/stores/reportStore'

const store = useGachaHeatmapStore()
const report = useReportStore()
const scrollers = ref<HTMLElement[]>([])

const load = () =>
  store
    .show()
    .then(() => nextTick(() => scrollers.value.forEach((s) => (s.scrollLeft = s.scrollWidth))))
onMounted(load)
watch(() => report.period, load)

const VIEWS = [
  { value: 'pulls', label: 'Pulls' },
  { value: 'molds', label: 'Molds' },
]
const noun = computed(() => (store.view === 'molds' ? 'molds' : 'pulls'))
const pick = (v: string) => {
  store.view = v as Kind
}
watch(() => store.view, load)

const heatmap = computed(() => (store.state.status === 'ready' ? store.state.heatmap : null))
const pct = (rate: number | null) => (rate === null ? '–' : `${(rate * 100).toFixed(2)}%`)
const signed = (diff: number | null) =>
  diff === null ? '–' : `${diff >= 0 ? '+' : '−'}${Math.abs(diff * 100).toFixed(2)} pts`
const signedCount = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`
const label = (d: Day) => {
  const [y, m, day] = d.day.split('-').map(Number)
  const head = `${WEEKDAYS[weekdayOf(d.day)]} ${day} ${MONTHS[m! - 1]} ${y} · ${d.pulls} ${noun.value} · ${d.ssr} SSR`
  if (d.expected !== undefined)
    return `${head} · ${d.expected.toFixed(1)} expected · ${signedCount(d.ssr - d.expected)}`
  return d.pulls ? `${head} · ${pct(d.ssr / d.pulls)}` : head
}
const best = computed(() => heatmap.value?.best?.map((i) => WEEKDAYS[i]).join(', '))
const picked = ref('')
const style = (cell: Day | null, grid: Grid) => {
  const tone = cellTone(cell, heatmap.value?.overall.rate ?? null, LIMITS[store.view].fullStrength)
  if (!tone) return {}
  const color = { better: '#2e9e5b', worse: '#d2562f', even: '#8a8a8a' }[tone.hue]
  return {
    background: `color-mix(in srgb, ${color} ${Math.round(15 + tone.strength * 85)}%, transparent)`,
    '--year': grid.year,
  }
}
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-4 pb-10">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 class="page-title">Gacha Heatmap</h2>
      <PeriodPicker />
    </div>
    <TapGroup label="View" :options="VIEWS" :selected="store.view" @pick="pick" />

    <p v-if="store.state.status === 'loading'" class="ink-soft italic">Loading…</p>
    <div v-else-if="store.state.status === 'error'" class="flex items-center gap-3">
      <p class="ink-soft">{{ store.state.error }}</p>
      <button type="button" class="focus underline" @click="load">Retry</button>
    </div>
    <p v-else-if="store.state.status === 'empty'" class="italic">Nothing logged</p>

    <template v-else-if="heatmap">
      <StickyNote
        v-for="(g, gi) in heatmap.grids"
        :key="g.year"
        :index="gi"
        class="flex flex-col gap-2"
      >
        <h3 class="running-head">{{ g.year }}</h3>
        <div :ref="(el) => el && (scrollers[gi] = el as HTMLElement)" class="overflow-x-auto pb-1">
          <div
            class="relative h-4 text-xs"
            :style="{ width: `${g.weeks.length * 1.1}rem`, marginLeft: '2rem' }"
          >
            <span
              v-for="m in g.months"
              :key="m.label"
              class="absolute"
              :style="{ left: `${m.week * 1.1}rem` }"
              >{{ m.label }}</span
            >
          </div>
          <div class="flex">
            <div class="grid w-8 shrink-0 grid-rows-7 gap-0.5 text-xs" aria-hidden="true">
              <span v-for="(w, i) in WEEKDAYS" :key="w" class="h-3 leading-3">{{
                i === 0 || i === 2 || i === 4 ? w : ''
              }}</span>
            </div>
            <div
              v-for="(week, wi) in g.weeks"
              :key="wi"
              class="mr-0.5 grid shrink-0 grid-rows-7 gap-0.5"
            >
              <template v-for="(cell, ci) in week" :key="ci">
                <button
                  v-if="cell"
                  type="button"
                  class="focus size-3 rounded-sm border border-current/15"
                  :style="style(cell, g)"
                  :aria-label="label(cell)"
                  :title="label(cell)"
                  @click="picked = label(cell)"
                />
                <span v-else class="size-3" />
              </template>
            </div>
          </div>
        </div>
      </StickyNote>
      <p class="min-h-5 text-sm" aria-live="polite">{{ picked || 'Tap a day for its counts.' }}</p>
      <p class="text-xs italic">
        {{
          store.view === 'molds'
            ? 'More molds, stronger colour. Green beats the odds, orange trails them.'
            : 'More pulls, stronger colour. Green beats the overall rate, orange trails it.'
        }}
      </p>

      <StickyNote :index="heatmap.grids.length" class="flex flex-col gap-2">
        <h3 class="running-head">
          {{ best ? `Luckiest day: ${best}` : `Too few ${noun} to call a lucky day` }}
        </h3>
        <div
          v-for="(w, i) in heatmap.weekdays"
          :key="i"
          class="flex flex-wrap items-baseline gap-x-2"
        >
          <span class="w-10">{{ WEEKDAYS[i] }}</span>
          <span v-if="w.expected !== undefined" class="tabular-nums"
            >{{ w.pulls }} molds · {{ w.ssr }} SSR · {{ w.expected.toFixed(1) }} expected</span
          >
          <span v-else class="tabular-nums"
            >{{ w.pulls }} pulls · {{ w.ssr }} SSR · {{ pct(w.rate) }}</span
          >
          <span v-if="w.pulls < LIMITS[store.view].minWeekday" class="text-xs italic"
            >too few to tell</span
          >
          <span v-else class="text-xs tabular-nums"
            >{{ w.expected !== undefined ? `${signedCount(w.ssr - w.expected)} · ` : ''
            }}{{ signed(w.diff) }}</span
          >
        </div>
      </StickyNote>
    </template>
  </main>
</template>
