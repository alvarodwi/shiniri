<script setup lang="ts">
import { computed, ref } from 'vue'

import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  attrIcon,
  attrLabel,
  attrOptions,
  facetCounts,
  FILTER_KEYS,
  noFilters,
} from '@/services/nikke/nikkeDatabase'
import type { FilterKey, Filters, Nikke } from '@/services/nikke/nikkeDatabase'

// The search box and filter panel the picker sheet and the database page share. The parent owns the
// query and the filters (v-model) and does the filtering; this draws them and keeps the facet counts.
// `extra` adds what only the database page has: rarity and the Limited / Overspec toggles.
const props = defineProps<{ nikkes: Nikke[]; scroller: HTMLElement | null; extra?: boolean }>()
const emit = defineEmits<{ enter: [e: KeyboardEvent] }>()
const query = defineModel<string>('query', { required: true })
const filters = defineModel<Filters>('filters', { required: true })

const facets = computed(() => facetCounts(props.nikkes, query.value, filters.value))
// Every attribute at once, in the order a player reads a unit, behind one Filters toggle.
const GROUPS: { key: FilterKey; label: string }[] = [
  { key: 'manufacturer', label: 'Maker' },
  { key: 'burst', label: 'Burst' },
  { key: 'class', label: 'Class' },
  { key: 'element', label: 'Element' },
  { key: 'weapon', label: 'Weapon' },
]
const open = ref(false)
// An option nobody matches under the current combination is dimmed, unless it is already on (so it can
// still be turned off).
const dead = (key: FilterKey, v: string) =>
  !filters.value[key].includes(v) && !facets.value[key].get(v)
const groups = computed(() =>
  [...GROUPS, ...(props.extra ? [{ key: 'rarity' as const, label: 'Rarity' }] : [])].map((g) => ({
    ...g,
    options: attrOptions(props.nikkes, g.key).map((v) => ({
      value: v,
      label: attrLabel(g.key, v),
      icon: g.key === 'rarity' ? undefined : attrIcon(g.key, v),
      color: g.key === 'element', // element icons are already coloured
      dim: dead(g.key, v),
    })),
  })),
)
const TOGGLES = [
  { value: 'limited', label: 'Limited' },
  { value: 'overspec', label: 'Overspec' },
] as const
const toggled = computed(() => TOGGLES.filter((t) => filters.value[t.value]).map((t) => t.value))
const activeCount = computed(
  () => FILTER_KEYS.reduce((n, k) => n + filters.value[k].length, 0) + toggled.value.length,
)

// The panel scrolls away with the grid, so opening it brings the top back into view.
function toggleOpen() {
  open.value = !open.value
  if (open.value) props.scroller?.scrollTo({ top: 0 })
}
function toggle(key: FilterKey, value: string) {
  const on = filters.value[key]
  filters.value = {
    ...filters.value,
    [key]: on.includes(value) ? on.filter((v) => v !== value) : [...on, value],
  }
}
const flip = (key: 'limited' | 'overspec') =>
  (filters.value = { ...filters.value, [key]: !filters.value[key] })
const clear = () => (filters.value = noFilters())
</script>

<template>
  <div class="paper sticky top-0 z-10 px-4 pt-2 pb-1">
    <input
      v-model="query"
      type="search"
      autocomplete="off"
      aria-label="Search Nikke"
      placeholder="Search name"
      class="input-line w-full"
      @keydown.enter="emit('enter', $event)"
    />

    <!-- One toggle sticks with the search; a superscript counts what is on, and Clear sits at the
         far end, away from the portraits. -->
    <div class="filter-line flex items-center justify-between pt-2">
      <button
        type="button"
        class="chapter-tab focus -ml-1"
        :aria-expanded="open"
        aria-controls="nikke-filters"
        @click="toggleOpen"
      >
        Filters<sup v-if="activeCount" class="ml-0.5 tabular-nums">{{ activeCount }}</sup>
        <svg
          v-if="open"
          class="tap-mark chapter-mark"
          viewBox="0 0 100 8"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
        </svg>
      </button>
      <button v-if="activeCount" type="button" class="btn-tape focus" @click="clear">
        <span class="tape-emoji -rotate-8" aria-hidden="true">🧹</span>Clear filters
      </button>
    </div>
  </div>

  <!-- All attributes at once on a yellow note, so the glyphs sit in note ink in both themes and every
       element colour still reads; it scrolls away with the grid. -->
  <div v-if="open" class="px-4 pt-2 pb-1">
    <StickyNote id="nikke-filters" tag="div" color="yellow" role="group" aria-label="Filters">
      <div class="flex flex-wrap gap-x-4">
        <div v-for="g in groups" :key="g.key">
          <div class="ink-soft pt-1 text-xs">{{ g.label }}</div>
          <TapGroup
            :variant="g.key === 'rarity' ? 'box' : 'glyph'"
            :label="g.label"
            :options="g.options"
            :selected="filters[g.key]"
            @pick="toggle(g.key, $event)"
          />
        </div>
        <div v-if="extra">
          <div class="ink-soft pt-1 text-xs">Only</div>
          <TapGroup
            variant="box"
            label="Only"
            :options="TOGGLES"
            :selected="toggled"
            @pick="flip($event as 'limited' | 'overspec')"
          />
        </div>
      </div>
    </StickyNote>
  </div>
</template>
