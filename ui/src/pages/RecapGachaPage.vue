<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { color, currencyArt, moldArt } from '@/components/gear/art'
import type { Art } from '@/components/gear/art'
import RecapLine from '@/components/RecapLine.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { costumeImage } from '@/services/costume/costumeDatabase'
import { openedLabel, shardLabel } from '@/services/recap/gachaRecap'
import { useGachaRecapStore } from '@/stores/gachaRecapStore'
import { MOLD_TYPES } from '@/types/molds'
import { stickerStyle } from '@/utils/sticker'

const store = useGachaRecapStore()
onMounted(() => store.load())

// Week is first; the toggle picks which column the one note shows.
const period = defineModel<string>('period', { required: true })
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

// Row art by label, a balance and its "spent" row alike; the SSR and copies rows have none.
// Sections that count what happened, not a balance: nothing there is "None", not "No change".
const EVENT_SECTIONS = new Set(['Molds opened', 'Pulls', 'Spending'])
const ROW_ART: Record<string, Art> = {}
const CURRENCY_ROWS = {
  Gems: 'gems',
  'Recruit vouchers': 'recruit_voucher',
  'Advanced recruit vouchers': 'adv_recruit_voucher',
  'Gold mileage': 'gold_mileage',
  'Silver mileage': 'silver_mileage',
} as const
for (const [label, c] of Object.entries(CURRENCY_ROWS))
  ROW_ART[label] = ROW_ART[`${label} spent`] = color(currencyArt(c))
for (const t of MOLD_TYPES) {
  const art = color(moldArt(t))
  ROW_ART[openedLabel(t)] = art
  if (t !== 'HQ Mold' && t !== 'Purple Mold' && t !== 'Yellow Mold') {
    ROW_ART[shardLabel(t)] = art
    ROW_ART[`${shardLabel(t)} spent`] = art
  }
}

// The headline is the span's recruit pulls.
const total = computed(() => column.value?.pulls ?? 0)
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
  <div class="flex flex-col gap-4">
    <p v-if="store.state.status === 'loading'" role="status" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else-if="store.state.status === 'error'">
      <p role="alert" class="flex flex-wrap items-center gap-2 py-4 text-sm">
        <span class="emoji-sticker" aria-hidden="true">⚠️</span>{{ store.state.error }}
        <button type="button" class="btn-tape focus" @click="store.load()">
          <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Retry
        </button>
      </p>
    </template>
    <p v-else-if="!ready" class="ink-soft py-8">Needs two daily snapshots</p>
    <template v-else-if="column">
      <TapGroup :options="options" :selected="period" label="Recap span" @pick="period = $event" />
      <StickyNote
        :key="column.title"
        :index="Math.max(index, 0)"
        class="recap-note flex flex-col gap-5"
      >
        <div class="flex items-end gap-3">
          <p class="count" aria-hidden="true">{{ shown }}</p>
          <p class="remark pb-2">
            <span v-if="!quiet" class="sr-only">{{ total }} </span
            >{{
              quiet
                ? `A quiet ${column.title.toLowerCase()}. `
                : `${total === 1 ? 'pull' : 'pulls'}, `
            }}{{ column.span }}
          </p>
        </div>
        <section v-for="s in column.sections" :key="s.title" class="flex flex-col gap-1">
          <h3 class="text-sm font-semibold tracking-wide uppercase">{{ s.title }}</h3>
          <p v-if="!s.rows.length" class="ink-soft text-sm">
            {{ EVENT_SECTIONS.has(s.title) ? 'None' : 'No change' }}
          </p>
          <ul v-else class="grid grid-cols-[max-content_1fr] gap-x-3">
            <RecapLine
              v-for="r in s.rows"
              :key="r.label"
              :row="r"
              :art="ROW_ART[r.label]"
              :index="Math.max(index, 0)"
            />
          </ul>
        </section>
      </StickyNote>

      <section class="flex flex-col gap-2" aria-label="Nikke obtained">
        <h3 class="text-sm font-semibold tracking-wide uppercase">Nikke obtained</h3>
        <p v-if="!column.nikkes.length" class="ink-soft text-sm">
          None this {{ period.toLowerCase() }}
        </p>
        <ul v-else class="strip">
          <li v-for="(n, i) in column.nikkes" :key="n.name" class="relative">
            <img
              v-if="ready.icons[n.name]"
              :src="ready.icons[n.name]"
              :alt="n.name"
              :title="n.name"
              class="photo-sticker block h-14 w-14"
              :style="stickerStyle(i)"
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
