<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'

import ModesStale from '@/components/modes/ModesStale.vue'
import StickyNote from '@/components/StickyNote.vue'
import { moldArt } from '@/services/art/art'
import type { Modes } from '@/services/modes/modes'
import { FLOOR_CAP } from '@/services/tower/rotation'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{ modes: Modes; reading: boolean }>()
defineEmits<{ refresh: [] }>()
// "50-36" is chapter 50, stage 36: the chapter is the big pencilled number.
const stageOf = (s: string | null) => s?.split('-') ?? null
const share = (floor: number | null, cap: number) =>
  floor === null ? 0 : Math.min(100, (floor / cap) * 100)
// 100% only for a cleared tower: a few floors short would round up to it.
const percent = (floor: number, cap: number) =>
  floor >= cap ? 100 : Math.min(99, Math.round(share(floor, cap)))
// Tracks start empty and fill once, a frame after the page opens.
const filled = ref(false)
onMounted(async () => {
  await nextTick()
  requestAnimationFrame(() => (filled.value = true))
})

// Tribe and the four manufacturer towers as one list of tracks: Tribe has no mold, so an emoji stands in.
const tracks = computed(() => {
  const m = props.modes
  return [
    { name: 'Tribe', floor: m.tribe, cap: FLOOR_CAP.tribe, art: null },
    ...m.towers.map((t) => ({
      name: t.tower,
      floor: t.floor,
      cap: FLOOR_CAP.maker,
      art: moldArt(`${t.tower} Mold`),
    })),
  ]
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <section aria-labelledby="campaign" class="flex flex-col gap-3">
      <h3 id="campaign" class="field-label">Campaign</h3>
      <StickyNote :index="0" class="campaign">
        <dl class="grid grid-cols-2 gap-4">
          <div v-for="c in ['normal', 'hard'] as const" :key="c">
            <dt class="field-label capitalize">{{ c }}</dt>
            <dd v-if="stageOf(modes.campaign[c])" class="font-display flex items-baseline gap-2">
              <span class="chapter">
                {{ stageOf(modes.campaign[c])![0] }}
                <svg
                  class="pencil"
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
                </svg>
              </span>
              <span class="stage-no"
                ><span class="ink-soft" aria-hidden="true">–</span
                >{{ stageOf(modes.campaign[c])![1] }}</span
              >
            </dd>
            <dd v-else class="ink-soft italic">No data</dd>
          </div>
        </dl>
      </StickyNote>
    </section>
    <section aria-labelledby="towers" class="flex flex-col gap-3">
      <h3 id="towers" class="field-label">Towers</h3>
      <ModesStale
        v-if="modes.stale"
        :stale="modes.stale"
        :reading="reading"
        @refresh="$emit('refresh')"
      />
      <StickyNote :index="1">
        <ul class="flex flex-col gap-4">
          <li v-for="(r, i) in tracks" :key="r.name">
            <div class="flex items-baseline justify-between gap-3">
              <p class="font-bold">
                {{ r.name }} tower
                <span class="ink-soft font-normal tabular-nums">
                  {{ r.floor === null ? 'No data' : `${r.floor} / ${r.cap}` }}</span
                >
              </p>
              <p
                v-if="r.floor !== null && r.floor >= r.cap"
                class="count-sticker px-1.5 text-xs font-semibold"
                style="background: var(--note-mint)"
              >
                Cleared
              </p>
              <p v-else-if="r.floor !== null" class="ink-soft text-sm italic">
                {{ r.cap - r.floor }} to go
              </p>
            </div>
            <div v-if="r.floor !== null" class="climb" :style="{ '--i': i }">
              <span class="rail" aria-hidden="true">
                <i :style="{ width: filled ? share(r.floor, r.cap) + '%' : '0%' }" />

                <span
                  class="rider"
                  :style="{ '--p': filled ? share(r.floor, r.cap) + '%' : '0%' }"
                  aria-hidden="true"
                >
                  <img v-if="r.art" :src="r.art" alt="" class="sticker" :style="stickerStyle(i)" />
                  <span v-else class="emoji-sticker" :style="stickerStyle(i)">🏰</span>
                </span>
              </span>
              <span v-if="r.floor !== null" class="pct font-display">
                {{ percent(r.floor, r.cap) }}%
              </span>
            </div>
          </li>
        </ul>
      </StickyNote>
    </section>
  </div>
</template>

<style scoped>
.chapter {
  position: relative;
  font-size: 2.75rem;
  line-height: 1;
  font-variant-numeric: tabular-nums lining-nums;
}
.stage-no {
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums lining-nums;
}
.pencil {
  position: absolute;
  inset: auto 0 -0.25rem;
  width: 100%;
  height: 0.5rem;
  fill: none;
  stroke: var(--ink);
  stroke-width: 1.6;
  stroke-linecap: round;
  vector-effect: non-scaling-stroke;
  opacity: 0.55;
}
.pencil path {
  vector-effect: non-scaling-stroke;
}
.climb {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 3rem;
  align-items: center;
  gap: 0 8px;
  height: 2.25rem;
  padding-left: 0.75rem;
}
/* The dotted pencil track of the step tracks, filled in ink as far as the floor has climbed. */
.rail {
  position: relative;
  height: 8px;
  background: radial-gradient(circle, var(--line) 0.8px, transparent 1.2px) 0 50% / 7px 8px repeat-x;
}
.rail i {
  position: absolute;
  inset-block: 2px;
  left: 0;
  background: var(--ink);
}
.rider {
  position: absolute;
  top: 50%;
  left: var(--p);
  translate: calc(var(--p) * -1) -50%; /* the sticker stays inside the rail, even at 100% */
  width: 2.25rem;
  height: 2.25rem;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.rider img {
  width: 2rem;
  height: 2rem;
  object-fit: contain;
}
.rider .emoji-sticker {
  font-size: 1.5rem;
}
.pct {
  text-align: right;
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums lining-nums;
}
@media (prefers-reduced-motion: no-preference) {
  .rail i,
  .rider {
    transition-property: width, left, translate;
    transition-duration: 600ms;
    transition-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
    transition-delay: calc(var(--i, 0) * 45ms);
  }
}
</style>
