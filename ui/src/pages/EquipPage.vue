<script setup lang="ts">
import { computed, onMounted } from 'vue'

import { classArt, corpArt } from '@/components/gear/art'
import GearGlyph from '@/components/gear/GearGlyph.vue'
import GearPreview from '@/components/gear/GearPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import { isPlaced } from '@/services/equip/equipCompare'
import type { EquipRow } from '@/services/equip/equipCompare'
import { useEquipStore } from '@/stores/equipStore'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

const store = useEquipStore()
const UNUSED_OPEN_MAX = 12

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
// The cells behind "unlogged", named so a folded note says where to look.
const overCells = (m: string) =>
  store.rows
    .filter((r) => r.manufacturer === m && r.equipped > r.haul)
    .map((r) => `${r.class} ${r.slot}`)
    .join(', ')
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-16">
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head"><span>Journal</span></p>
      <h2 class="page-title text-center">Equip</h2>
    </header>
    <p v-if="store.status === 'loading'" class="ink-soft py-8">Reading the sheet…</p>
    <p v-else-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <p v-else-if="store.loaded && !store.rows.length" class="ink-soft py-8">Nothing logged yet.</p>
    <template v-else-if="store.rows.length">
      <section class="flex flex-col gap-5 pt-6">
        <!-- Named in the order the numbers read, so the heading is also the legend. -->
        <h3 class="field-label eq-head">Worn / haul</h3>
        <!-- One note per manufacturer, open: the class × slot grid is the ledger. Fold one for its totals. -->
        <StickyNote v-for="(m, i) in makers" :key="m" :index="i" tag="details" open>
          <summary
            class="eq-sum focus flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 gap-y-0.5"
          >
            <GearGlyph :src="corpArt(m)" :index="i" />
            <span class="font-semibold">{{ m }}</span>
            <span v-if="makerOver(m)" class="eq-over italic">unlogged</span>
            <span class="ml-auto tabular-nums"
              >{{ total(m, 'equipped')
              }}<span class="ink-soft text-sm"> / {{ total(m, 'haul') }}</span></span
            >
            <span class="eq-caret i-ph-caret-down-bold text-lg" aria-hidden="true" />
            <!-- Folded, the note still says which cells are over. -->
            <span v-if="makerOver(m)" class="eq-cells ink-soft basis-full pb-1 text-sm">{{
              overCells(m)
            }}</span>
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
                  <GearGlyph :src="classArt(c)" :title="c" :index="ci + i + 1" />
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
                    }}<span class="ink-soft text-sm font-normal"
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

      <!-- Past a dozen tiles the spare stock folds, so the page stays short. -->
      <details class="pt-8" :open="inventory.length <= UNUSED_OPEN_MAX">
        <summary
          class="eq-sum focus field-label eq-head flex min-h-11 cursor-pointer items-center gap-2"
        >
          Unused<span v-if="inventory.length"> ({{ inventory.length }})</span>
          <span class="eq-caret i-ph-caret-down-bold text-lg" aria-hidden="true" />
        </summary>
        <!-- A few tiles fill the row in threes, so they are not lost in a four-column grid. -->
        <ul
          v-if="inventory.length"
          class="grid gap-3 pt-3"
          :class="inventory.length <= 3 ? 'grid-cols-3' : 'grid-cols-4 sm:grid-cols-6'"
        >
          <li
            v-for="g in inventory"
            :key="`${g.manufacturer}-${g.class}-${g.slot}`"
            class="flex flex-col gap-2.5"
          >
            <GearPreview
              :manufacturer="g.manufacturer as Manufacturer"
              :class-type="g.class as ClassType"
              :slot-type="g.slot as Slot"
              :count="g.unused"
            />
            <!-- The badges are icons; the words are for a phone, which has no hover. -->
            <span class="eq-cap text-center text-xs leading-tight" aria-hidden="true"
              >{{ g.class }} {{ g.slot }}</span
            >
          </li>
        </ul>
        <p v-else class="ink-soft pt-2 text-sm">Every logged piece is worn.</p>
      </details>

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
.eq-head {
  font-size: 1.125rem;
}
.eq-sum {
  list-style: none;
}
.eq-sum::-webkit-details-marker {
  display: none;
}
details[open] .eq-caret {
  transform: rotate(180deg);
}
/* Open, the grid itself marks the over cell, so the folded hint goes. */
details[open] .eq-cells {
  display: none;
}
/* Worn but never logged: an ink proofreader's squiggle, not colour, so it holds on every note. */
.eq-over {
  font-weight: 700;
  text-decoration: underline wavy;
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
}
</style>
