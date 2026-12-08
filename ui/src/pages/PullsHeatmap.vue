<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import PeriodPicker from '@/components/report/PeriodPicker.vue'
import StickyNote from '@/components/StickyNote.vue'
import {
  cellTone,
  WEEKDAYS,
  MIN_WEEKDAY_PULLS,
  weekdayOf,
  type Day,
  type Grid,
} from '@/services/pullsHeatmap/heatmap'
import { usePullsHeatmapStore } from '@/stores/pullsHeatmapStore'
import { useReportStore } from '@/stores/reportStore'

const store = usePullsHeatmapStore()
const report = useReportStore()
const scrollers = ref<HTMLElement[]>([])

const load = () =>
  store
    .show()
    .then(() => nextTick(() => scrollers.value.forEach((s) => (s.scrollLeft = s.scrollWidth))))
onMounted(load)
watch(() => report.period, load)

const heatmap = computed(() => (store.state.status === 'ready' ? store.state.heatmap : null))
const pct = (rate: number | null) => (rate === null ? '–' : `${(rate * 100).toFixed(2)}%`)
const signed = (diff: number | null) =>
  diff === null ? '–' : `${diff >= 0 ? '+' : '−'}${Math.abs(diff * 100).toFixed(2)} pts`
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]
const label = (d: Day) => {
  const [y, m, day] = d.day.split('-').map(Number)
  const rate = d.pulls ? ` · ${pct(d.ssr / d.pulls)}` : ''
  return `${WEEKDAYS[weekdayOf(d.day)]} ${day} ${MONTH_NAMES[m! - 1]} ${y} · ${d.pulls} pulls · ${d.ssr} SSR${rate}`
}
const best = computed(() => heatmap.value?.best?.map((i) => WEEKDAYS[i]).join(' and '))
const picked = ref('')
const style = (cell: Day | null, grid: Grid) => {
  const tone = cellTone(cell, heatmap.value?.overall.rate ?? null)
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
      <h2 class="page-title">Pull Heatmap</h2>
      <PeriodPicker />
    </div>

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
            :style="{ width: `${g.weeks.length * 1.1}rem`, marginLeft: '1.5rem' }"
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
            <div class="grid w-6 shrink-0 grid-rows-7 gap-0.5 text-xs" aria-hidden="true">
              <span v-for="(w, i) in WEEKDAYS" :key="w" class="h-3 leading-3">{{
                i % 2 === 0 ? w.slice(0, 1) : ''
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
        More pulls, stronger colour. Green beats the overall rate, orange trails it.
      </p>

      <StickyNote :index="heatmap.grids.length" class="flex flex-col gap-2">
        <h3 class="running-head">
          {{ best ? `Luckiest day: ${best}` : 'Too few pulls to call a lucky day' }}
        </h3>
        <div
          v-for="(w, i) in heatmap.weekdays"
          :key="i"
          class="flex flex-wrap items-baseline gap-x-2"
        >
          <span class="w-10">{{ WEEKDAYS[i] }}</span>
          <span class="tabular-nums"
            >{{ w.pulls }} pulls · {{ w.ssr }} SSR · {{ pct(w.rate) }}</span
          >
          <span v-if="w.pulls < MIN_WEEKDAY_PULLS" class="text-xs italic">too few to tell</span>
          <span v-else class="text-xs tabular-nums">{{ signed(w.diff) }}</span>
        </div>
      </StickyNote>
    </template>
  </main>
</template>
