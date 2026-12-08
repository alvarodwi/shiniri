<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { classArt, corpArt, currencyArt, rockArt } from '@/components/gear/art'
import Glyph from '@/components/gear/Glyph.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { formatDate } from '@/services/stats/format'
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
// Game art for a section or row by its label. `white` art is inked by Glyph; colour art gets a keyline.
type Art = { src: string; white: boolean }
const white = (src: string): Art => ({ src, white: true })
const color = (src: string): Art => ({ src, white: false })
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
  ROW_ART[`Recycle ${m}`] = white(corpArt(m))
}
ROW_ART['Recycle Abnormal'] = white(corpArt('Abnormal'))
for (const c of ['Attacker', 'Defender', 'Supporter'] as const)
  ROW_ART[`Recycle ${c}`] = white(classArt(c))

const total = computed(() => column.value?.sections.reduce((n, s) => n + s.rows.length, 0) ?? 0)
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
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Journal</p>
      <h2 class="page-title">Recap</h2>
    </header>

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
            <span class="sr-only">{{ total }} changes, </span
            >{{
              quiet
                ? `A quiet ${column.title.toLowerCase()}. `
                : `${total === 1 ? 'change' : 'changes'}, `
            }}{{ column.span }}
          </p>
        </div>
        <section v-for="s in column.sections" :key="s.title" class="flex flex-col gap-1">
          <h3 class="text-sm font-semibold tracking-wide uppercase">{{ s.title }}</h3>
          <p v-if="!s.rows.length" class="ink-soft text-sm">No change</p>
          <ul v-else class="flex flex-col">
            <li v-for="r in s.rows" :key="r.label" class="row">
              <span class="delta" :class="{ long: r.change.length > 7 }">{{ r.change }}</span>
              <span class="flex flex-col pb-1">
                <span class="text-sm">{{ r.label }}</span>
                <span v-if="r.value !== null" class="ink-soft text-sm">now {{ r.value }}</span>
              </span>
              <span v-if="ROW_ART[r.label]" class="art">
                <Glyph v-if="ROW_ART[r.label]!.white" :src="ROW_ART[r.label]!.src" :index="index" />
                <img v-else :src="ROW_ART[r.label]!.src" alt="" class="color-art" />
              </span>
            </li>
          </ul>
        </section>
      </StickyNote>
    </template>
  </main>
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
/* A ledger line: the change is the loudest thing on it; the game art is a big sticker stuck over the note's edge. */
.row {
  position: relative;
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding-block: 4px;
  border-bottom: 1px solid var(--rule);
}
.delta {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 2.25rem;
  line-height: 1.1;
  font-variant-numeric: tabular-nums lining-nums;
  min-width: 5.5rem;
}
.delta.long {
  font-size: 1.25rem;
  min-width: 5.5rem;
}
.art {
  position: absolute;
  right: -22px;
  top: 50%;
  translate: 0 -50%;
  width: 3.5rem;
  height: 3.5rem;
  pointer-events: none;
}
.art :deep(img) {
  width: 100%;
  height: 100%;
}
.color-art {
  object-fit: contain;
  rotate: calc(var(--tilt, 3deg) * 3);
  filter: drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff)
    drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 3px 3px rgb(42 36 30 / 0.25));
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
