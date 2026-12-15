<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import {
  classArt,
  color,
  corpArt,
  currencyArt,
  recycleArt,
  rockArt,
  white,
} from '@/components/gear/art'
import type { Art } from '@/components/gear/art'
import RecapLine from '@/components/RecapLine.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { formatDate, formatSigned } from '@/services/stats/format'
import { useRecapStore } from '@/stores/recapStore'

const store = useRecapStore()
onMounted(() => store.load())

// Week is first; the toggle picks which column the one note shows.
const period = ref('Week')
const index = computed(() => {
  const st = store.state
  return st.status === 'ready' && st.recap
    ? st.recap.columns.findIndex((c) => c.title === period.value)
    : -1
})
const column = computed(() => {
  const st = store.state
  return st.status === 'ready' && st.recap ? st.recap.columns[Math.max(index.value, 0)] : null
})
const options = computed(() => {
  const st = store.state
  return st.status === 'ready' && st.recap
    ? st.recap.columns.map((c) => ({ value: c.title, label: c.title }))
    : []
})
// Section rows by label. Tower rows keep the inked corp glyph; recycle rows take the coloured consoles.
const RECYCLE_ROWS = [
  'Personal',
  'Attacker',
  'Defender',
  'Supporter',
  'Elysion',
  'Missilis',
  'Tetra',
  'Pilgrim',
  'Abnormal',
]
const ROW_ART: Record<string, Art> = {
  Attacker: white(classArt('Attacker')),
  Defender: white(classArt('Defender')),
  Supporter: white(classArt('Supporter')),
  Credits: color(currencyArt('credits')),
  'Battle data': color(currencyArt('battle_data')),
  'Core dust': color(currencyArt('core_dust')),
  Modules: color(rockArt),
}
for (const m of ['Elysion', 'Missilis', 'Tetra', 'Pilgrim'] as const) {
  ROW_ART[`${m} tower`] = white(corpArt(m))
}
for (const r of RECYCLE_ROWS) ROW_ART[`Recycle ${r}`] = color(recycleArt(r))

// The headline is floors climbed across all five towers; synchro levels sit in the remark beside it.
const total = computed(() => column.value?.floors ?? 0)
const synchro = computed(() => column.value?.synchro ?? 0)
// The headline figure counts up from 0 when a note is pressed on; reduced motion shows it at once.
const shown = ref(0)
watch(
  total,
  (to) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !to)
      return void (shown.value = to)
    const t0 = performance.now()
    const tick = (t: number) => {
      const k = Math.min((t - t0) / 700, 1)
      shown.value = Math.round(to * (1 - (1 - k) ** 4))
      if (k < 1) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  },
  { immediate: true },
)

const quiet = computed(() => column.value?.sections.every((s) => !s.rows.length) ?? false)
</script>

<template>
  <div class="flex flex-col gap-4">
    <p v-if="store.state.status === 'loading'" role="status" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.state.status === 'error'">
      <p role="alert" class="py-4">{{ store.state.error }}</p>
      <button type="button" class="focus press" @click="store.load()">Retry</button>
    </template>
    <p v-else-if="!store.state.recap" class="ink-soft py-8">Needs two daily snapshots</p>
    <template v-else>
      <p class="ink-soft text-sm">As of {{ formatDate(store.state.recap.asOf) }}</p>
      <TapGroup :options="options" :selected="period" label="Recap span" @pick="period = $event" />
      <StickyNote
        v-if="column"
        :key="column.title"
        :index="Math.max(index, 0)"
        class="recap-note flex flex-col gap-5"
      >
        <div class="flex items-end gap-3">
          <p class="count" aria-hidden="true">{{ shown }}</p>
          <p class="remark pb-2">
            <span v-if="!quiet" class="sr-only">{{ total }} </span>{{
              quiet
                ? `A quiet ${column.title.toLowerCase()}. `
                : `${Math.abs(total) === 1 ? 'floor' : 'floors'}${synchro ? ` · ${formatSigned(synchro)} synchro` : ''}, `
            }}{{ column.span }}
          </p>
        </div>
        <section v-for="s in column.sections" :key="s.title" class="flex flex-col gap-1">
          <h3 class="text-sm font-semibold tracking-wide uppercase">{{ s.title }}</h3>
          <p v-if="!s.rows.length" class="ink-soft text-sm">No change</p>
          <ul v-else class="grid grid-cols-[max-content_1fr] gap-x-3">
            <RecapLine
              v-for="r in s.rows"
              :key="r.label"
              :row="r"
              :art="ROW_ART[r.label]"
              :index="index"
            />
          </ul>
        </section>
      </StickyNote>
    </template>
  </div>
</template>

<style scoped>
.remark {
  font-family: 'Klee One', Literata, serif;
}
.count {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 6rem;
  line-height: 0.85;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums lining-nums;
  min-width: 2ch;
}
/* The one moment: the other note is peeled off and this one pressed on at its tilt. */
.recap-note {
  animation: press 320ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes press {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.96);
  }
}
@media (prefers-reduced-motion: reduce) {
  .recap-note {
    animation: none;
  }
}
</style>
