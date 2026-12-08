<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { costumeImage } from '@/services/costume/costumeDatabase'
import { formatDate } from '@/services/stats/format'
import { useGachaRecapStore } from '@/stores/gachaRecapStore'

const store = useGachaRecapStore()
onMounted(() => store.load())

// Week is first; the toggle picks which column the one note shows.
const period = ref('Week')
const ready = computed(() => {
  const st = store.state
  return st.status === 'ready' && st.recap ? st : null
})
const index = computed(
  () => ready.value?.recap?.columns.findIndex((c) => c.title === period.value) ?? -1,
)
const column = computed(() => ready.value?.recap?.columns[Math.max(index.value, 0)] ?? null)
const options = computed(
  () => ready.value?.recap?.columns.map((c) => ({ value: c.title, label: c.title })) ?? [],
)

// The headline counts the five sections only, not the strips.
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
// Images whose file is missing fall back to the text line.
const broken = ref(new Set<string>())
</script>

<template>
  <main class="flex w-full max-w-3xl flex-col gap-4 px-4 pb-10">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head">Gacha</p>
      <h2 class="page-title">Recap</h2>
    </header>

    <p v-if="store.state.status === 'loading'" role="status" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.state.status === 'error'">
      <p role="alert" class="py-4">{{ store.state.error }}</p>
      <button type="button" class="focus press" @click="store.load()">Retry</button>
    </template>
    <p v-else-if="!ready" class="ink-soft py-8">Needs two daily snapshots</p>
    <template v-else-if="column">
      <p class="ink-soft text-sm">As of {{ formatDate(ready.recap!.asOf) }}</p>
      <TapGroup :options="options" :selected="period" label="Recap span" @pick="period = $event" />
      <StickyNote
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
            </li>
          </ul>
        </section>
      </StickyNote>

      <section class="flex flex-col gap-2" aria-label="Nikke obtained">
        <h3 class="text-sm font-semibold tracking-wide uppercase">Nikke obtained</h3>
        <p v-if="!column.nikkes.length" class="ink-soft text-sm">
          None this {{ period.toLowerCase() }}
        </p>
        <ul v-else class="strip">
          <li v-for="n in column.nikkes" :key="n.name" class="relative">
            <img
              v-if="ready.icons[n.name]"
              :src="ready.icons[n.name]"
              :alt="n.name"
              :title="n.name"
              class="block h-14 w-14 object-cover"
            />
            <span v-else class="ink-soft text-sm">{{ n.name }}</span>
            <span
              v-if="n.copies > 1"
              class="count-sticker absolute -right-1 -bottom-1 px-1 text-xs font-bold"
            >
              ×{{ n.copies }}
            </span>
            <span
              v-if="n.isNew"
              class="count-sticker absolute -top-1 -left-1 px-1 text-xs font-bold"
            >
              NEW
            </span>
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-2" aria-label="Costumes">
        <h3 class="text-sm font-semibold tracking-wide uppercase">Costumes</h3>
        <p v-if="ready.artMissing && column.costumes.length" class="ink-soft text-sm">
          Costume art is missing: the CostumeDatabase tab could not be read.
        </p>
        <p v-if="!column.costumes.length" class="ink-soft text-sm">
          None this {{ period.toLowerCase() }}
        </p>
        <ul v-else class="strip">
          <li v-for="c in column.costumes" :key="c.text" class="w-24">
            <img
              v-if="c.costume && costumeImage(c.costume.image) && !broken.has(c.costume.costumeId)"
              :src="costumeImage(c.costume.image)!"
              :alt="`${c.costume.nikke}, ${c.costume.costumeName}`"
              class="photo-sticker block aspect-[2/3] w-full object-[50%_12%]"
              @error="broken.add(c.costume.costumeId)"
            />
            <span class="block text-xs">{{ c.costume?.costumeName ?? c.text }}</span>
          </li>
        </ul>
      </section>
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
/* The one moment: the other note is peeled off and this one pressed on at its tilt. */
.strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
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
