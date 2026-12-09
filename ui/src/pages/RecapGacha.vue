<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { color, currencyArt, moldArt } from '@/components/gear/art'
import type { Art } from '@/components/gear/art'
import RecapLine from '@/components/RecapLine.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { costumeImage } from '@/services/costume/costumeDatabase'
import { shardLabel } from '@/services/recap/gachaRecap'
import { formatDate } from '@/services/stats/format'
import { useGachaRecapStore } from '@/stores/gachaRecapStore'
import { MOLD_TYPES } from '@/types/molds'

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

// Row art by label; the Nikke-named SSR rows and the counts have none.
const ROW_ART: Record<string, Art> = {
  Gems: color(currencyArt('gems')),
  'Gems spent on pulls': color(currencyArt('gems')),
  'Recruit vouchers': color(currencyArt('recruit_voucher')),
  'Tickets spent on pulls': color(currencyArt('recruit_voucher')),
  'Advanced recruit vouchers': color(currencyArt('adv_recruit_voucher')),
  'Gold mileage': color(currencyArt('gold_mileage')),
  'Silver mileage': color(currencyArt('silver_mileage')),
}
for (const t of MOLD_TYPES) {
  const art = color(moldArt(t))
  ROW_ART[t] = art // the "+n opened" row
  if (t !== 'HQ Mold' && t !== 'Purple Mold' && t !== 'Yellow Mold') {
    ROW_ART[shardLabel(t)] = art
    ROW_ART[`${shardLabel(t)} spent`] = art
  }
}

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
  <div class="flex flex-col gap-4">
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
