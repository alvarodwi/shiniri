<script setup lang="ts">
import { computed } from 'vue'

import type { LevelPoint } from '@/services/level/levelRows'

// `target` is the level about to be saved on `date`; null when the form can't save one yet.
const props = defineProps<{ points: LevelPoint[]; target?: number | null; date?: string }>()

const day = (iso: string) => Date.parse(iso) / 86_400_000
// Fixed wobble (in % of the plot height) so the ink line looks hand-drawn but never shifts per render.
const WOBBLE = [0.5, -0.4, 0.7, -0.3, 0.2, -0.6, 0.4]

type XY = { x: number; y: number }

// The pencilled next point, when it lands on or after the last logged day.
const next = computed(() => {
  const last = props.points[props.points.length - 1]
  if (!last || props.target == null || !props.date || day(props.date) < day(last.date)) return null
  return { date: props.date, level: props.target }
})

// Positions as percentages: x by date, y by level, padded so the line never touches the frame.
const plot = computed(() => {
  const pts = props.points
  if (!pts.length) return null
  const all = next.value ? [...pts, next.value] : pts
  const t0 = day(all[0].date)
  const t1 = day(all[all.length - 1].date)
  const lo = all[0].level
  const hi = all[all.length - 1].level
  const at = ({ date, level }: LevelPoint): XY => ({
    x: 4 + (t1 === t0 ? 92 : ((day(date) - t0) / (t1 - t0)) * 92),
    y: 90 - (hi === lo ? 40 : ((level - lo) / (hi - lo)) * 80),
  })
  const xy = pts.map(at)
  return { xy, last: xy[xy.length - 1], next: next.value && at(next.value) }
})

// Each segment cut into short pieces nudged off the straight line, like a pen dragged by hand.
const inked = computed(() => {
  const xy = plot.value?.xy ?? []
  const out: string[] = []
  let k = 0
  xy.forEach((p, i) => {
    const q = xy[i + 1]
    out.push(`${p.x},${p.y}`)
    if (!q) return
    for (let s = 1; s < 4; s++, k++) {
      const f = s / 4
      out.push(`${p.x + (q.x - p.x) * f},${p.y + (q.y - p.y) * f + WOBBLE[k % WOBBLE.length]!}`)
    }
  })
  return out.join(' ')
})

const pace = computed(() => {
  const pts = props.points
  const days = day(pts[pts.length - 1].date) - day(pts[0].date)
  return days > 0 ? (pts[pts.length - 1].level - pts[0].level) / days : 0
})
</script>

<template>
  <figure v-if="plot && points.length > 1" class="m-0 flex flex-col gap-1">
    <figcaption class="ink-soft flex justify-between text-xs tabular-nums">
      <span>Level over time</span>
      <span v-if="pace > 0" class="font-hand">≈ {{ pace.toFixed(1) }} a day</span>
    </figcaption>
    <div class="relative mt-6 mb-2 h-32">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        class="absolute inset-0 size-full overflow-visible"
        role="img"
        :aria-label="`Level ${points[0].level} on ${points[0].date} to ${points[points.length - 1].level} on ${points[points.length - 1].date}`"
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
        class="bg-ink absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
        :class="i === plot.xy.length - 1 ? 'size-2.5' : 'size-1.5'"
        :style="{ left: `${p.x}%`, top: `${p.y}%` }"
      />
      <template v-if="plot.next">
        <span
          aria-hidden="true"
          class="rule-ink absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed"
          :style="{ left: `${plot.next.x}%`, top: `${plot.next.y}%` }"
        />
        <span
          class="ink-soft font-hand absolute text-sm whitespace-nowrap tabular-nums"
          :style="{
            left: `${plot.next.x}%`,
            top: `${plot.next.y}%`,
            translate: '-100% -150%',
            rotate: '-3deg',
          }"
          >{{ target }}?</span
        >
      </template>
      <span
        v-else
        class="font-hand absolute text-sm whitespace-nowrap tabular-nums"
        :style="{ left: `${plot.last.x}%`, top: `${plot.last.y}%`, translate: '-100% -150%' }"
        >{{ points[points.length - 1].level }}</span
      >
    </div>
    <div class="ink-soft flex justify-between text-xs tabular-nums">
      <span>{{ points[0].date }}</span>
      <span>{{ next?.date ?? points[points.length - 1].date }}</span>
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
