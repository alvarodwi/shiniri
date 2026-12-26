<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import SeasonStepper from '@/components/SeasonStepper.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  ALL,
  cellTone,
  FILTERS,
  MONTHS,
  WEEKDAYS,
  LIMITS,
  type Kind,
  weekdayOf,
  type Day,
  type Grid,
  type Tone,
  type Tally,
} from '@/services/gachaHeatmap/heatmap'
import { addDays } from '@/services/stats/rules'
import { useGachaHeatmapStore } from '@/stores/gachaHeatmapStore'

const store = useGachaHeatmapStore()
const scrollers = ref<HTMLElement[]>([])

const load = (read = store.show) =>
  read().then(() => nextTick(() => scrollers.value.forEach((s) => (s.scrollLeft = s.scrollWidth))))
onMounted(() => load(store.open))

const VIEWS = [
  { value: 'pulls', label: 'Pulls' },
  { value: 'molds', label: 'Molds' },
]
const noun = computed(() => (store.view === 'molds' ? 'molds' : 'pulls'))
const nounOf = (n: number) => (n === 1 ? noun.value.slice(0, -1) : noun.value)
const pick = (v: string) => {
  store.view = v as Kind
  store.filter = ALL
}
watch(
  () => [store.view, store.filter],
  () => load(),
)

const heatmap = computed(() => (store.state.status === 'ready' ? store.state.heatmap : null))
const pct = (rate: number | null) => (rate === null ? '–' : `${(rate * 100).toFixed(2)}%`)
const signed = (diff: number | null) =>
  diff === null ? '–' : `${diff >= 0 ? '+' : '−'}${Math.abs(diff * 100).toFixed(2)} pts`
const signedCount = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(1)}`
const heading = (d: Day) => {
  const [y, m, day] = d.day.split('-').map(Number)
  return `${WEEKDAYS[weekdayOf(d.day)]} ${day} ${MONTHS[m - 1]} ${y}`
}
// A Molds day with no opens has no `expected` of its own: it expected nothing.
const expectedOf = (d: Day) => (store.view === 'molds' ? (d.expected ?? 0) : undefined)
const label = (d: Day) => {
  const head = `${heading(d)} · ${d.pulls} ${nounOf(d.pulls)} · ${d.ssr} SSR`
  const expected = expectedOf(d)
  if (expected !== undefined)
    return `${head} · ${expected.toFixed(1)} expected · ${signedCount(d.ssr - expected)}`
  return d.pulls ? `${head} · ${pct(d.ssr / d.pulls)}` : head
}
// The day's figures as the note shows them, and the one-line verdict pencilled under them.
const figures = (d: Day) => [
  { value: String(d.pulls), name: nounOf(d.pulls) },
  { value: String(d.ssr), name: 'SSR' },
  expectedOf(d) !== undefined
    ? { value: expectedOf(d)!.toFixed(1), name: 'expected' }
    : { value: pct(d.pulls ? d.ssr / d.pulls : null), name: 'rate' },
]
// The note takes the cell's own verdict as its paper: mint beats the odds, apricot trails them.
const paper = (d: Day) => {
  const hue = cellTone(d, heatmap.value?.overall.rate ?? null, LIMITS[store.view].fullStrength)?.hue
  return ({ better: 'mint', worse: 'apricot' } as const)[hue as 'better'] ?? 'yellow'
}
const verdict = (d: Day) => {
  if (d.expected !== undefined && d.pulls)
    return `${signedCount(d.ssr - d.expected)} SSR against the odds`
  if (store.view === 'molds') return ''
  const overall = heatmap.value?.overall.rate ?? null
  return d.pulls && overall !== null
    ? `${signed(d.ssr / d.pulls - overall)} against the overall rate`
    : ''
}
// One year at a time, stepped like a raid season; the weekday note below still counts every year.
const years = computed(() => (heatmap.value?.grids ?? []).map((g) => Number(g.year)).reverse())
const chosen = ref<number>()
const year = computed(() =>
  chosen.value !== undefined && years.value.includes(chosen.value)
    ? chosen.value
    : years.value[years.value.length - 1],
)
const grid = computed(() => heatmap.value?.grids.find((g) => Number(g.year) === year.value))
const pickYear = (y: number) => {
  chosen.value = y
  pickedDay.value = null
  nextTick(() => scrollers.value.forEach((s) => (s.scrollLeft = s.scrollWidth)))
}
const best = computed(() => heatmap.value?.best?.map((i) => WEEKDAYS[i]).join(', '))
// Kept as a date, so a view or filter change shows that same day's figures from the new data.
const pickedDay = ref<string | null>(null)
const cells = computed(() => (grid.value?.weeks.flat() ?? []).filter((c): c is Day => !!c))
const picked = computed(() => cells.value.find((c) => c.day === pickedDay.value) ?? null)
// Tapping the picked day again puts it down.
const pickDay = (d: string) => (pickedDay.value = pickedDay.value === d ? null : d)
// Roving focus: the grid is one tab stop, on the last focused day, the picked one, or today.
const focusDay = ref<string | null>(null)
const tabStop = computed(
  () =>
    [focusDay.value, pickedDay.value].find((d) => cells.value.some((c) => c.day === d)) ??
    cells.value.at(-1)?.day,
)
const STEP: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }
// Arrows move focus only (Enter or Space picks); they stop at the year's first day and at today.
const move = (e: KeyboardEvent) => {
  const from = (e.target as HTMLElement).dataset.day
  if (!(e.key in STEP) || !from) return
  e.preventDefault()
  const to = addDays(from, STEP[e.key])
  const el = (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-day="${to}"]`)
  if (el) {
    focusDay.value = to
    el.focus()
  }
}
// Half-track bar for a weekday's diff: grows right when lucky, left when not, scaled to the widest.
const reach = computed(() =>
  Math.max(
    1e-9,
    ...(heatmap.value?.weekdays ?? []).map((w) =>
      w.diff === null || w.pulls < LIMITS[store.view].minWeekday ? 0 : Math.abs(w.diff),
    ),
  ),
)
const bar = (diff: number) => ({
  width: `${(Math.abs(diff) / reach.value) * 50}%`,
  [diff >= 0 ? 'left' : 'right']: '50%',
  background: diff >= 0 ? '#1f7a45' : '#b8431f',
})
const tint = ({ hue, strength }: Tone) =>
  `color-mix(in srgb, ${{ better: '#2e9e5b', worse: '#d2562f', even: '#8a8a8a' }[hue]} ${Math.round(15 + strength * 85)}%, transparent)`
const style = (cell: Day | null, grid: Grid) => {
  const tone = cellTone(cell, heatmap.value?.overall.rate ?? null, LIMITS[store.view].fullStrength)
  return tone ? { background: tint(tone), '--year': grid.year } : {}
}
// A weekday's counts, or the overall ones under `head`: the baseline the rows are measured against.
const tallyLine = (head: string, t: Tally) =>
  [
    head,
    `${t.pulls} ${nounOf(t.pulls)}`,
    `${t.ssr} SSR`,
    t.expected !== undefined ? `${t.expected.toFixed(1)} expected` : pct(t.rate),
  ]
    .filter(Boolean)
    .join(' · ')
// The legend's swatches: the green ramp by strength, then one full orange and one full grey.
const legend = computed(() =>
  store.view === 'molds'
    ? 'More molds, stronger colour. Green beats the odds, orange trails them, grey is even.'
    : 'More pulls, stronger colour. Green beats the overall rate, orange trails it, grey is even.',
)
const RAMP = [0.25, 0.5, 0.75, 1].map((strength) => tint({ hue: 'better', strength }))
// Weekdays with enough pulls to be compared; under two, there is nothing to call lucky.
const full = computed(
  () => heatmap.value?.weekdays.filter((w) => w.pulls >= LIMITS[store.view].minWeekday).length ?? 0,
)
const most = computed(() => {
  const w = heatmap.value?.weekdays ?? []
  const i = w.reduce((t, x, j) => (x.pulls > w[t].pulls ? j : t), 0)
  const need = LIMITS[store.view].minWeekday
  return w[i].pulls >= need
    ? `Only ${WEEKDAYS[i]} has ${need} ${noun.value} so far`
    : `Most so far: ${WEEKDAYS[i]}, ${w[i].pulls} of ${need} ${noun.value}`
})
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-4 pb-10">
    <h2 class="page-title flex items-center gap-3">
      Heatmap
      <span class="emoji-sticker inline-block -rotate-6 text-[1.75rem]" aria-hidden="true">🗓️</span>
    </h2>
    <TapGroup label="View" :options="VIEWS" :selected="store.view" @pick="pick" />
    <TapGroup
      :label="store.view === 'molds' ? 'Mold type' : 'Source'"
      :options="FILTERS[store.view]"
      :selected="store.filter"
      @pick="(v) => (store.filter = v)"
    />

    <p v-if="store.state.status === 'loading'" class="ink-soft italic">Loading…</p>
    <p
      v-else-if="store.state.status === 'error'"
      role="alert"
      class="flex flex-wrap items-center gap-2 text-sm"
    >
      <span class="emoji-sticker" aria-hidden="true">⚠️</span>{{ store.state.error }}
      <button type="button" class="btn-tape focus" @click="load(store.open)">
        <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Retry
      </button>
    </p>
    <p v-else-if="store.state.status === 'empty'" class="italic">Nothing logged</p>

    <template v-else-if="heatmap">
      <SeasonStepper
        v-if="grid && years.length > 1"
        :seasons="years"
        :season="year"
        label="Year"
        @pick="pickYear"
      />
      <p v-else-if="grid" class="running-head">{{ year }}</p>
      <StickyNote v-if="grid" :key="grid.year" :index="0" class="flex flex-col gap-2">
        <div class="flex">
          <div
            class="grid w-10 shrink-0 grid-rows-[1.25rem_repeat(7,1.75rem)] gap-0.5 text-sm"
            aria-hidden="true"
          >
            <span />
            <span v-for="(w, i) in WEEKDAYS" :key="w" class="leading-7">{{
              i === 0 || i === 2 || i === 4 ? w : ''
            }}</span>
          </div>
          <div
            :ref="(el) => el && (scrollers[0] = el as HTMLElement)"
            class="min-w-0 overflow-x-auto pb-1"
          >
            <div
              class="relative mb-0.5 h-5 text-sm"
              :style="{ width: `${grid.weeks.length * 2}rem` }"
            >
              <span
                v-for="m in grid.months"
                :key="m.label"
                class="absolute"
                :style="{ left: `${m.week * 2}rem` }"
                >{{ m.label }}</span
              >
            </div>
            <div class="flex" role="group" aria-label="Days" @keydown="move">
              <div
                v-for="(week, wi) in grid.weeks"
                :key="wi"
                class="mr-1 grid shrink-0 grid-rows-7 gap-0.5"
              >
                <template v-for="(cell, ci) in week" :key="ci">
                  <button
                    v-if="cell"
                    type="button"
                    class="focus relative size-7 rounded-sm border border-current/15"
                    :style="style(cell, grid)"
                    :aria-label="label(cell)"
                    :aria-pressed="picked?.day === cell.day"
                    :tabindex="cell.day === tabStop ? 0 : -1"
                    :data-day="cell.day"
                    :title="label(cell)"
                    @focus="focusDay = cell.day"
                    @click="pickDay(cell.day)"
                  >
                    <!-- The pencil underline of TapGroup, drawn inside the cell: rows are 2px apart. -->
                    <svg
                      v-if="picked?.day === cell.day"
                      class="tap-mark chapter-mark"
                      style="inset: auto 4px 4px; width: calc(100% - 8px)"
                      viewBox="0 0 100 8"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
                    </svg>
                  </button>
                  <span v-else class="size-7" />
                </template>
              </div>
            </div>
          </div>
        </div>
        <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span class="sr-only">{{ legend }}</span>
          <span class="flex items-center gap-1" aria-hidden="true">
            Less
            <span
              v-for="c in RAMP"
              :key="c"
              class="size-3 rounded-sm border border-current/15"
              :style="{ background: c }"
            />
            More
          </span>
          <span class="flex items-center gap-1" aria-hidden="true">
            <span
              class="size-3 rounded-sm border border-current/15"
              :style="{ background: tint({ hue: 'worse', strength: 1 }) }"
            />
            trails
          </span>
          <span class="flex items-center gap-1" aria-hidden="true">
            <span
              class="size-3 rounded-sm border border-current/15"
              :style="{ background: tint({ hue: 'even', strength: 1 }) }"
            />
            even
          </span>
        </p>
      </StickyNote>
      <StickyNote
        v-if="picked"
        :key="picked.day"
        :color="paper(picked)"
        class="stick-on flex flex-col gap-2"
      >
        <h3 class="font-display text-xl">{{ heading(picked) }}</h3>
        <dl class="flex gap-6" aria-live="polite">
          <div v-for="f in figures(picked)" :key="f.name" class="flex flex-col-reverse">
            <dt class="text-sm">{{ f.name }}</dt>
            <dd class="font-display m-0 mb-1 text-3xl leading-none font-semibold tabular-nums">
              {{ f.value }}
            </dd>
          </div>
        </dl>
        <p v-if="verdict(picked)" class="font-hand text-sm font-semibold tabular-nums">
          {{ verdict(picked) }}
        </p>
      </StickyNote>
      <p v-else class="text-sm" aria-live="polite">Tap a day for its counts.</p>

      <StickyNote :color="best ? 'mint' : 'blue'" class="flex flex-col gap-4">
        <div v-if="best">
          <h3 class="text-sm">Luckiest day</h3>
          <p class="font-display text-5xl leading-tight font-semibold">{{ best }}</p>
        </div>
        <h3 v-else-if="full >= 2" class="running-head">
          No weekday beats the {{ store.view === 'molds' ? 'odds' : 'rate' }} yet
        </h3>
        <div v-else class="flex flex-col gap-1">
          <h3 class="running-head">Too few {{ noun }} to call a lucky day</h3>
          <p class="text-sm tabular-nums">{{ most }}.</p>
        </div>
        <p class="text-xs tabular-nums">{{ tallyLine('Overall', heatmap.overall) }}</p>
        <ol v-if="full >= 2" class="m-0 flex list-none flex-col gap-3 p-0">
          <li
            v-for="(w, i) in heatmap.weekdays"
            :key="i"
            class="grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-3"
            :class="heatmap.best?.includes(i) && 'font-semibold'"
          >
            <span>{{ WEEKDAYS[i] }}</span>
            <span
              v-if="w.diff !== null && w.pulls >= LIMITS[store.view].minWeekday"
              class="relative h-3 border-x border-current/30"
              aria-hidden="true"
            >
              <span class="absolute inset-y-0 left-1/2 w-px bg-current/40" />
              <span class="absolute inset-y-0.5 rounded-sm" :style="bar(w.diff)" />
            </span>
            <span v-else class="text-xs italic"
              >under {{ LIMITS[store.view].minWeekday }} {{ noun }}</span
            >
            <span class="text-sm tabular-nums">{{
              w.pulls < LIMITS[store.view].minWeekday
                ? ''
                : w.expected !== undefined
                  ? signedCount(w.ssr - w.expected)
                  : signed(w.diff)
            }}</span>
            <span class="col-start-2 col-end-4 text-xs font-normal tabular-nums">{{
              tallyLine('', w)
            }}</span>
          </li>
        </ol>
      </StickyNote>
    </template>
  </main>
</template>
