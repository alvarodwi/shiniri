<script setup lang="ts">
import { computed } from 'vue'

import type { LevelPoint } from '@/services/level/levelRows'

const props = defineProps<{ points: LevelPoint[] }>()

const day = (iso: string) => Date.parse(iso) / 86_400_000

// Positions as percentages: x by date, y by level, padded so the line never touches the frame.
const plot = computed(() => {
  const pts = props.points
  if (!pts.length) return null
  const t0 = day(pts[0].date)
  const t1 = day(pts[pts.length - 1].date)
  const lo = pts[0].level
  const hi = pts[pts.length - 1].level
  const at = ({ date, level }: LevelPoint) => ({
    x: 4 + (t1 === t0 ? 92 : ((day(date) - t0) / (t1 - t0)) * 92),
    y: 90 - (hi === lo ? 40 : ((level - lo) / (hi - lo)) * 80),
  })
  const xy = pts.map(at)
  return { xy, last: xy[xy.length - 1], line: xy.map((p) => `${p.x},${p.y}`).join(' ') }
})
</script>

<template>
  <figure v-if="plot && points.length > 1" class="m-0 flex flex-col gap-1">
    <figcaption class="ink-soft flex justify-between text-xs tabular-nums">
      <span>Level over time</span>
      <span>{{ points[points.length - 1].level }}</span>
    </figcaption>
    <div class="rule-ink relative h-32 border">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        class="absolute inset-0 size-full"
        role="img"
        :aria-label="`Level ${points[0].level} on ${points[0].date} to ${points[points.length - 1].level} on ${points[points.length - 1].date}`"
      >
        <polyline
          :points="plot.line"
          fill="none"
          stroke="var(--gold)"
          stroke-width="2"
          stroke-linejoin="round"
          vector-effect="non-scaling-stroke"
        />
      </svg>
      <span
        class="bg-gold absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        :style="{ left: `${plot.last.x}%`, top: `${plot.last.y}%` }"
      />
    </div>
    <div class="ink-soft flex justify-between text-xs tabular-nums">
      <span>{{ points[0].date }}</span>
      <span>{{ points[points.length - 1].date }}</span>
    </div>
  </figure>
</template>
