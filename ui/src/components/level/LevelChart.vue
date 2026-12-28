<script setup lang="ts">
import { computed } from 'vue'

import type { LevelPoint } from '@/services/level/levelRows'

// `target` is the level about to be saved on `date`; null when the form can't save one yet.
const props = defineProps<{ points: LevelPoint[]; target?: number | null; date?: string }>()

type XY = { x: number; y: number }
const day = (iso: string) => Date.parse(iso) / 86_400_000
// Fixed wobble (in % of the plot height) so the ink line looks hand-drawn but never shifts per render.
const WOBBLE = [0.5, -0.4, 0.7, -0.3, 0.2, -0.6, 0.4]
// Long histories flatten into a diagonal where the pencilled step vanishes, so show recent days only.
const WINDOW_DAYS = 90
const MIN_POINTS = 6

// The recent stretch of the history: every point in the window, or the last few when it is sparse.
const pts = computed(() => {
  const all = props.points
  const last = all[all.length - 1]
  if (!last) return []
  const recent = all.filter((p) => day(p.date) >= day(last.date) - WINDOW_DAYS)
  return recent.length >= MIN_POINTS ? recent : all.slice(-MIN_POINTS)
})
const trimmed = computed(() => pts.value.length < props.points.length)
// Days the plotted stretch really covers; a sparse history falls back to its last few points.
const spanDays = computed(() => Math.round(day(lastPt.value.date) - day(pts.value[0].date)))

const lastPt = computed(() => pts.value[pts.value.length - 1])
// The pencilled next point, when it lands on or after the last logged day.
const next = computed(() => {
  const last = lastPt.value
  const level = props.target ?? null
  if (!last || level === null || !props.date || day(props.date) < day(last.date)) return null
  return { date: props.date, level }
})
// The axis always runs to the form's date, so an invalid level doesn't rescale the chart mid-typing.
const endDate = computed(() =>
  props.date && day(props.date) >= day(lastPt.value.date) ? props.date : lastPt.value.date,
)

// Positions as percentages: x by date, y by level, padded so the line never touches the frame.
const plot = computed(() => {
  if (!pts.value.length) return null
  const t0 = day(pts.value[0].date)
  const t1 = day(endDate.value)
  const lo = pts.value[0].level
  const hi = next.value ? next.value.level : lastPt.value.level
  const at = ({ date, level }: LevelPoint): XY => ({
    x: 4 + (t1 === t0 ? 92 : ((day(date) - t0) / (t1 - t0)) * 92),
    y: 90 - (hi === lo ? 40 : ((level - lo) / (hi - lo)) * 80),
  })
  const xy = pts.value.map(at)
  const last = xy[xy.length - 1]
  return {
    xy,
    last,
    next: next.value && at(next.value),
  }
})

// Each segment cut into short pieces nudged off the straight line, like a pen dragged by hand.
const inked = computed(() => {
  const xy = plot.value?.xy ?? []
  const cuts = xy.length > 30 ? 1 : 4
  const out: string[] = []
  let k = 0
  xy.forEach((p, i) => {
    const q = xy[i + 1]
    out.push(`${p.x},${p.y}`)
    if (!q) return
    for (let s = 1; s < cuts; s++, k++) {
      const f = s / cuts
      out.push(`${p.x + (q.x - p.x) * f},${p.y + (q.y - p.y) * f + WOBBLE[k % WOBBLE.length]}`)
    }
  })
  return out.join(' ')
})

// Days a level over the plotted stretch, so it matches what the chart shows. The sim's Pace note
// averages the whole log instead.
const pace = computed(() => {
  const levels = lastPt.value.level - pts.value[0].level
  return levels > 0 ? (day(lastPt.value.date) - day(pts.value[0].date)) / levels : 0
})

const label = computed(
  () =>
    `Level ${pts.value[0].level} on ${pts.value[0].date} to ${lastPt.value.level} on ${lastPt.value.date}` +
    (next.value ? `, next ${next.value.level} on ${next.value.date}` : ''),
)
</script>

<template>
  <figure v-if="plot && pts.length > 1" class="m-0 flex flex-col gap-1">
    <figcaption class="ink-soft flex justify-between text-xs tabular-nums">
      <span>{{ trimmed ? `Level, last ${spanDays} days` : 'Level over time' }}</span>
      <span v-if="pace > 0 && !next" class="font-hand">≈ {{ pace.toFixed(1) }} days a level</span>
    </figcaption>
    <div class="relative mt-6 mb-2 h-24 sm:h-32">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        class="absolute inset-0 size-full overflow-visible"
        role="img"
        :aria-label="label"
      >
        <!-- Two strokes, the thin one a hair off the thick, read as ink rather than a vector. -->
        <polyline
          :points="inked"
          fill="none"
          stroke="var(--ink)"
          stroke-width="2.25"
          stroke-linejoin="round"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
        />
        <polyline
          :points="inked"
          fill="none"
          stroke="var(--ink)"
          stroke-width="1"
          stroke-opacity="0.45"
          transform="translate(0.4 0.9)"
          vector-effect="non-scaling-stroke"
        />
        <line
          v-if="plot.next"
          :x1="plot.last.x"
          :y1="plot.last.y"
          :x2="plot.next.x"
          :y2="plot.next.y"
          stroke="var(--pencil)"
          stroke-width="1.5"
          stroke-dasharray="3 4"
          stroke-linecap="round"
          vector-effect="non-scaling-stroke"
          class="lv-draw"
        />
      </svg>
      <!-- Dots are HTML so the stretched viewBox can't squash them into ellipses. -->
      <span
        v-for="(p, i) in plot.xy"
        :key="i"
        aria-hidden="true"
        class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ink)]"
        :class="i === plot.xy.length - 1 ? 'size-2.5' : 'size-1.5'"
        :style="{ left: `${p.x}%`, top: `${p.y}%` }"
      />
      <span
        v-if="plot.next"
        aria-hidden="true"
        class="rule-ink absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed"
        :style="{ left: `${plot.next.x}%`, top: `${plot.next.y}%` }"
      />
      <span
        aria-hidden="true"
        class="ink-soft font-hand absolute text-sm whitespace-nowrap tabular-nums"
        :style="{ left: `${plot.xy[0].x}%`, top: `${plot.xy[0].y}%`, translate: '-20% -170%' }"
        >{{ pts[0].level }}</span
      >
      <!-- The svg label already names the pencilled level, so this one is for the eye. -->
      <span
        aria-hidden="true"
        class="ink-soft font-hand absolute text-sm whitespace-nowrap tabular-nums"
        :title="plot.next ? 'Pencilled in: what Save would log' : undefined"
        :style="{
          left: `${(plot.next ?? plot.last).x}%`,
          top: `${(plot.next ?? plot.last).y}%`,
          translate: '-100% -150%',
          rotate: '-3deg',
        }"
        >{{ plot.next ? `${target}?` : lastPt.level }}</span
      >
    </div>
    <div class="ink-soft flex justify-between text-xs tabular-nums">
      <span>{{ pts[0].date }}</span>
      <span>{{ endDate }}</span>
    </div>
  </figure>
</template>

<style scoped>
/* The pencil line draws itself in once per new target, from the last ink point outward. */
.lv-draw {
  animation: lv-draw 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes lv-draw {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .lv-draw {
    animation: none;
  }
}
</style>
