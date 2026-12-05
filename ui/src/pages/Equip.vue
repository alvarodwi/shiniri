<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { classArt, corpArt } from '@/components/gear/art'
import GearPreview from '@/components/gear/GearPreview.vue'
import Glyph from '@/components/gear/Glyph.vue'
import StickyNote from '@/components/StickyNote.vue'
import { isPlaced } from '@/services/equip/equipCompare'
import type { EquipRow } from '@/services/equip/equipCompare'
import { useEquipStore } from '@/stores/equipStore'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

const store = useEquipStore()

onMounted(() => store.load())

// Both views keep the game's bag order: manufacturer, class, slot. A name the app has no art for
// sorts last and reads as plain text.
const rank = (list: readonly string[], v: string) => {
  const i = list.indexOf(v)
  return i < 0 ? list.length : i
}
const unplaced = computed(() => store.rows.filter((r) => !isPlaced(r)))

const rows = computed(() =>
  [...store.rows].sort(
    (a, b) =>
      rank(MANUFACTURERS, a.manufacturer) - rank(MANUFACTURERS, b.manufacturer) ||
      rank(CLASS_TYPES, a.class) - rank(CLASS_TYPES, b.class) ||
      rank(SLOTS, a.slot) - rank(SLOTS, b.slot),
  ),
)
const inventory = computed(() => rows.value.filter((r) => r.unused > 0 && isPlaced(r)))
// Haul and worn, one collapsible block per manufacturer: totals up front, the class × slot grid inside.
const makers = computed(() =>
  MANUFACTURERS.filter((m) => store.rows.some((r) => r.manufacturer === m)),
)
const at = (m: string, c: string, s: string) =>
  store.rows.find((r) => r.manufacturer === m && r.class === c && r.slot === s)
const isOver = (r?: EquipRow) => !!r && r.equipped > r.haul
const total = (m: string, k: 'haul' | 'equipped') =>
  store.rows.filter((r) => r.manufacturer === m).reduce((n, r) => n + r[k], 0)
const makerOver = (m: string) => store.rows.some((r) => r.manufacturer === m && r.equipped > r.haul)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-24">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head"><span>Journal</span></p>
      <h2 class="page-title text-center">Equip</h2>
    </header>
    <p class="ink-soft pt-3 text-sm">
      Gear haul against what your NIKKEs wear. Unused is the spare stock; a wavy underline marks
      gear worn but never logged.
    </p>

    <p v-if="store.status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <p v-else-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <p v-else-if="store.loaded && !store.rows.length" class="ink-soft py-8">Nothing logged yet.</p>
    <template v-else-if="store.rows.length">
      <section class="flex flex-col gap-3 pt-6">
        <h3 class="field-label">Unused</h3>
        <ul v-if="inventory.length" class="grid grid-cols-4 gap-3 sm:grid-cols-6">
          <li v-for="g in inventory" :key="`${g.manufacturer}-${g.class}-${g.slot}`">
            <GearPreview
              :manufacturer="g.manufacturer as Manufacturer"
              :class-type="g.class as ClassType"
              :slot-type="g.slot as Slot"
              :count="g.unused"
            />
          </li>
        </ul>
        <p v-else class="ink-soft text-sm">Every logged piece is worn.</p>
      </section>

      <section class="flex flex-col gap-5 pt-8">
        <!-- Named in the order the numbers read, so the heading is also the legend. -->
        <h3 class="field-label">Worn / haul</h3>
        <!-- One note per manufacturer; folded, it shows the totals, open, the class × slot grid. -->
        <StickyNote v-for="(m, i) in makers" :key="m" :index="i" tag="details">
          <summary class="eq-sum focus flex min-h-11 cursor-pointer items-center gap-2">
            <Glyph :src="corpArt(m)" :index="i" />
            <span class="font-semibold">{{ m }}</span>
            <span v-if="makerOver(m)" class="eq-over text-sm italic">unlogged</span>
            <span class="ml-auto tabular-nums"
              >{{ total(m, 'equipped')
              }}<span class="ink-soft text-sm"> / {{ total(m, 'haul') }}</span></span
            >
            <span class="eq-caret i-ph-caret-down-bold ink-soft" aria-hidden="true" />
          </summary>
          <table class="mt-1 w-full table-fixed text-sm tabular-nums">
            <thead>
              <tr>
                <th scope="col" class="w-9 py-1"><span class="sr-only">Class</span></th>
                <th
                  v-for="s in SLOTS"
                  :key="s"
                  scope="col"
                  class="field-label py-1 text-right text-sm"
                >
                  {{ s }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(c, ci) in CLASS_TYPES" :key="c">
                <th scope="row" class="py-1.5 text-left">
                  <Glyph :src="classArt(c)" :title="c" :index="ci + i + 1" />
                  <span class="sr-only">{{ c }}</span>
                </th>
                <td
                  v-for="s in SLOTS"
                  :key="s"
                  class="py-1.5 text-right"
                  :class="{ 'eq-over': isOver(at(m, c, s)) }"
                >
                  <template v-if="at(m, c, s)"
                    >{{ at(m, c, s)!.equipped
                    }}<span class="ink-soft text-xs font-normal"
                      >/{{ at(m, c, s)!.haul }}</span
                    ></template
                  >
                  <span v-else class="ink-soft">–</span>
                </td>
              </tr>
            </tbody>
          </table>
        </StickyNote>
      </section>

      <section v-if="unplaced.length" class="flex flex-col gap-2 pt-8">
        <h3 class="field-label">Unplaced ({{ unplaced.length }})</h3>
        <p class="ink-soft text-sm">
          Rows the grid cannot place. Fix the manufacturer, class or slot text in EquipCompare.
        </p>
        <ul class="text-sm tabular-nums">
          <li v-for="(r, i) in unplaced" :key="i">
            {{ r.manufacturer || '(blank)' }} / {{ r.class || '(blank)' }} /
            {{ r.slot || '(blank)' }}: worn {{ r.equipped }} / haul {{ r.haul }}
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.eq-sum {
  list-style: none;
}
.eq-sum::-webkit-details-marker {
  display: none;
}
details[open] .eq-caret {
  transform: rotate(180deg);
}
/* Worn but never logged: an ink proofreader's squiggle, not colour, so it holds on every note. */
.eq-over {
  font-weight: 700;
  text-decoration: underline wavy;
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
}
</style>
