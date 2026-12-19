<script setup lang="ts">
import { computed } from 'vue'

import { FRAME_CUTOFFS, showRank } from '@/services/soloRaid/soloRaidRows'
import type { SoloRecord } from '@/services/soloRaid/soloRaidRows'

// One year's seasons, oldest first.
const props = defineProps<{ seasons: SoloRecord[] }>()

// A guide line per frame cutoff, so the tier each season earned shows at a glance.
const GUIDES = FRAME_CUTOFFS

const ranks = computed(() => props.seasons.map((s) => s.rank))
// Lower is better, so the axis runs from 0% at the top down to the year's worst, with headroom;
// never shorter than the 10% guide, so both guides always show.
const floor = computed(
  () => Math.max(GUIDES.at(-1)!, ...ranks.value.map((r) => r?.pct ?? 0)) * 1.15,
)
const y = (pct: number) => 10 + (pct / floor.value) * 80
// The right edge is left clear for the guide labels.
const x = (i: number) => {
  const n = props.seasons.length
  return n === 1 ? 46 : 6 + (i / (n - 1)) * 80
}

// Points per season; a season without a rank yet is null and breaks the line.
// A % point with no ranked neighbour has no line to read it by, so it is pencilled with its value.
const points = computed(() =>
  ranks.value.map((r, i) =>
    r
      ? {
          x: x(i),
          y: y(r.pct),
          place: r.place,
          lone: r.place === undefined && !ranks.value[i - 1] && !ranks.value[i + 1],
          rank: showRank(r),
        }
      : null,
  ),
)
// Runs of consecutive ranked seasons, each drawn as its own line.
const runs = computed(() => {
  const out: string[][] = [[]]
  for (const p of points.value) {
    if (p) out.at(-1)!.push(`${p.x},${p.y}`)
    else if (out.at(-1)!.length) out.push([])
  }
  return out.filter((r) => r.length > 1).map((r) => r.join(' '))
})

const label = computed(
  () =>
    'Rank per season: ' +
    props.seasons
      .map((s) => `season ${s.season} ${s.rank ? showRank(s.rank) : 'no rank yet'}`)
      .join(', '),
)
</script>

<template>
  <figure class="m-0 flex flex-col gap-1">
    <div class="relative mt-4 mb-1 h-32 sm:h-40">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        class="absolute inset-0 size-full overflow-visible"
        role="img"
        :aria-label="label"
      >
        <line
          v-for="g in GUIDES"
          :key="g"
          x1="0"
          x2="100"
          :y1="y(g)"
          :y2="y(g)"
          stroke="var(--pencil)"
          stroke-width="1"
          stroke-dasharray="2 4"
          stroke-opacity="0.6"
          vector-effect="non-scaling-stroke"
        />
        <!-- Two strokes, the thin one a hair off the thick, read as ink (as LevelChart draws). -->
        <template v-for="(r, i) in runs" :key="i">
          <polyline
            :points="r"
            fill="none"
            stroke="var(--ink)"
            stroke-width="2.25"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
          <polyline
            :points="r"
            fill="none"
            stroke="var(--ink)"
            stroke-width="1"
            stroke-opacity="0.45"
            transform="translate(0.4 0.9)"
            vector-effect="non-scaling-stroke"
          />
        </template>
      </svg>
      <!-- Guide and point labels are HTML so the stretched viewBox can't squash them. -->
      <span
        v-for="g in GUIDES"
        :key="g"
        aria-hidden="true"
        class="ink-soft font-hand absolute right-0 text-xs tabular-nums"
        :style="{ top: `${y(g)}%`, translate: '0 -110%' }"
        >{{ g }}%</span
      >
      <template v-for="(p, i) in points" :key="i">
        <span
          v-if="p"
          aria-hidden="true"
          class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ink)]"
          :class="p.place === undefined ? 'size-1.5' : 'rush-place size-2.5'"
          :style="{ left: `${p.x}%`, top: `${p.y}%` }"
        />
        <span
          v-if="p && p.place !== undefined"
          aria-hidden="true"
          class="font-hand absolute text-sm whitespace-nowrap tabular-nums"
          :style="{ left: `${p.x}%`, top: `${p.y}%`, translate: '-50% -150%', rotate: '-3deg' }"
          >#{{ p.place }}</span
        >
        <span
          v-else-if="p && p.lone"
          aria-hidden="true"
          class="font-hand absolute text-sm whitespace-nowrap tabular-nums"
          :style="{ left: `${p.x}%`, top: `${p.y}%`, translate: '-50% -150%', rotate: '-3deg' }"
          >{{ p.rank }}</span
        >
      </template>
    </div>
    <div class="relative h-4 text-xs tabular-nums" aria-hidden="true">
      <span
        v-for="(s, i) in seasons"
        :key="s.season"
        class="ink-soft absolute -translate-x-1/2"
        :style="{ left: `${x(i)}%` }"
        >{{ s.season }}</span
      >
    </div>
  </figure>
</template>

<style scoped>
/* A placement is the best result there is: a ringed dot, like a pencilled circle round it. */
.rush-place {
  outline: 1.5px solid var(--ink);
  outline-offset: 2px;
}
</style>
