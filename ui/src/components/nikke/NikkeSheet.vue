<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
import TapGroup from '@/components/TapGroup.vue'
import {
  attrIcon,
  attrLabel,
  attrOptions,
  facetCounts,
  FILTER_KEYS,
  filterNikkes,
  nikkeIcon,
  noFilters,
} from '@/services/nikke/nikkeDatabase'
import type { FilterKey, Nikke } from '@/services/nikke/nikkeDatabase'
import { stickerStyle } from '@/utils/sticker'

// The picker's bottom sheet: a portrait grid with search and attribute filters. Portraits lie flat
// as prints; a picked one peels up as a photo-sticker with a count label. In multi mode a tap adds one more (the badge counts repeats) and the tray
// removes; in single mode a tap picks and closes.
const props = defineProps<{ nikkes: Nikke[]; picked: string[]; single?: boolean }>()
const emit = defineEmits<{
  pick: [name: string]
  unpick: [index: number]
  clearAll: []
  close: []
}>()

const query = ref('')
const filters = ref(noFilters())
const results = computed(() => filterNikkes(props.nikkes, query.value, filters.value))
const activeCount = computed(() => FILTER_KEYS.reduce((n, k) => n + filters.value[k].length, 0))
const facets = computed(() => facetCounts(props.nikkes, query.value, filters.value))
// One attribute open at a time under the search, in the order a player reads a unit.
const TABS: { key: FilterKey; label: string }[] = [
  { key: 'manufacturer', label: 'Maker' },
  { key: 'burst', label: 'Burst' },
  { key: 'class', label: 'Class' },
  { key: 'element', label: 'Element' },
  { key: 'weapon', label: 'Weapon' },
]
const openKey = ref<FilterKey | null>(null)
const options = computed(() =>
  openKey.value
    ? attrOptions(props.nikkes, openKey.value).map((v) => ({
        value: v,
        label: attrLabel(openKey.value!, v),
        icon: attrIcon(openKey.value!, v),
        color: openKey.value === 'element', // element icons are already coloured
        dim: dead(openKey.value!, v),
      }))
    : [],
)
// An option nobody matches under the current combination is dimmed, unless it is already on (so it can
// still be turned off).
const dead = (key: FilterKey, v: string) =>
  !filters.value[key].includes(v) && !facets.value[key].get(v)
const counts = computed(() => {
  const m = new Map<string, number>()
  for (const name of props.picked) m.set(name, (m.get(name) ?? 0) + 1)
  return m
})
const byName = computed(() => new Map(props.nikkes.map((n) => [n.name, n])))

// Icons whose file is missing; a letter tile shows instead of a broken image.
const broken = ref(new Set<string>())
const icon = (n: Nikke) => (broken.value.has(n.resourceId) ? null : nikkeIcon(n.resourceId))
const trayIcon = (name: string) => {
  const n = byName.value.get(name)
  return n ? icon(n) : null
}

function toggle(key: FilterKey, value: string) {
  const on = filters.value[key]
  filters.value[key] = on.includes(value) ? on.filter((v) => v !== value) : [...on, value]
}
const clear = () => {
  filters.value = noFilters()
  query.value = ''
}

function tap(name: string) {
  emit('pick', name)
  if (props.single) emit('close')
}
// Enter picks the last name standing. Enter that confirms IME input is left alone.
function onEnter(e: KeyboardEvent) {
  if (e.isComposing) return
  e.preventDefault()
  if (results.value.length === 1) tap(results.value[0].name)
}

// Esc only fires from inside the dialog, so focus it on open and hand focus back on close. The page
// behind stops scrolling meanwhile.
// shortcut: no focus trap, Tab can leave the dialog; add one if keyboard use matters.
const dialog = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const opener = document.activeElement as HTMLElement | null
onMounted(() => {
  dialog.value?.focus()
  document.documentElement.style.overflow = 'hidden'
})
onBeforeUnmount(() => {
  document.documentElement.style.overflow = ''
  opener?.focus()
})
</script>

<template>
  <div
    class="sheet-scrim bg-graphite/60 fixed inset-0 z-50 flex items-end"
    @click.self="emit('close')"
  >
    <div
      ref="dialog"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-label="Pick Nikke"
      class="sheet-panel paper ink relative mx-auto flex h-[88dvh] w-full max-w-xl flex-col rounded-t-[6px] shadow-[0_-8px_24px_rgb(0_0_0/0.3)] outline-none"
      @keydown.esc="emit('close')"
    >
      <div class="px-4 pt-4 pb-3">
        <div class="flex items-center justify-between gap-2">
          <h3 v-if="single" class="font-shop text-xl">Pick Nikke</h3>
          <h3 v-else class="font-shop text-xl tabular-nums" aria-live="polite">
            Selected ({{ picked.length }})
          </h3>
          <button
            v-if="!single"
            type="button"
            class="btn-tape focus disabled:opacity-45"
            :disabled="!picked.length"
            @click="emit('clearAll')"
          >
            <span class="tape-emoji rotate-8" aria-hidden="true">🗑️</span>Clear all
          </button>
        </div>
        <ul
          v-if="!single && picked.length"
          class="flex gap-3 overflow-x-auto px-1 pt-3 pb-1"
          aria-label="Picked Nikkes"
        >
          <li v-for="(name, i) in picked" :key="i" class="w-12 shrink-0">
            <button
              type="button"
              class="peel-off focus block w-full text-left"
              :aria-label="`Remove ${name}`"
              :title="`Remove ${name}`"
              @click="emit('unpick', i)"
            >
              <span class="photo-peel" :style="stickerStyle(i)">
                <img
                  v-if="trayIcon(name)"
                  :src="trayIcon(name)!"
                  alt=""
                  class="photo-sticker block size-12"
                />
                <span v-else class="photo-slot grid size-12 place-items-center">
                  {{ name.charAt(0) }}
                </span>
              </span>
              <span class="mt-1 block truncate text-xs">{{ name }}</span>
            </button>
          </li>
        </ul>
        <p v-else-if="!single" class="ink-soft pt-1 text-sm">Tap a portrait to add it.</p>
      </div>

      <!-- Everything between the selection and Done scrolls as one, so a short phone never loses the
           grid: the search and the filter line stick. -->
      <div ref="scroller" class="min-h-0 grow overflow-y-auto">
        <div class="paper sticky top-0 z-10 px-4 pt-2 pb-1">
          <input
            v-model="query"
            type="search"
            autocomplete="off"
            aria-label="Search Nikke"
            placeholder="Search name"
            class="input-line w-full"
            @keydown.enter="onEnter"
          />

          <!-- The attributes as a contents line: a tap unfolds that one's glyphs (and folds the
               last), a superscript counts what is on. Sticks with the search. -->
          <div class="filter-line flex justify-between pt-1" aria-label="Filters" role="group">
            <button
              v-for="t in TABS"
              :key="t.key"
              type="button"
              class="chapter-tab focus"
              :aria-expanded="openKey === t.key"
              aria-controls="nikke-filter-row"
              @click="openKey = openKey === t.key ? null : t.key"
            >
              {{ t.label
              }}<sup v-if="filters[t.key].length" class="ml-0.5 tabular-nums">{{
                filters[t.key].length
              }}</sup>
              <svg
                v-if="openKey === t.key"
                class="tap-mark chapter-mark"
                viewBox="0 0 100 8"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M3 5 C18 3 38 6 58 4.5 C74 3.5 88 5.5 97 3" />
              </svg>
            </button>
          </div>
          <div v-if="openKey" id="nikke-filter-row">
            <TapGroup
              :key="openKey"
              variant="glyph"
              :label="openKey"
              :options="options"
              :selected="filters[openKey]"
              @pick="toggle(openKey, $event)"
            />
          </div>
        </div>

        <p class="ink-soft flex min-h-11 items-center justify-between px-4 text-sm" role="status">
          <span class="tabular-nums">{{ results.length }} of {{ nikkes.length }}</span>
          <button v-if="activeCount || query" type="button" class="btn-tape focus" @click="clear">
            <span class="tape-emoji -rotate-8" aria-hidden="true">🧹</span>Clear filters
          </button>
        </p>

        <ul class="grid grid-cols-4 content-start gap-x-3 gap-y-2 px-4 pt-1 pb-4 sm:grid-cols-5">
          <li v-for="(n, i) in results" :key="n.nameCode">
            <button
              type="button"
              class="focus press group relative block w-full text-left"
              :aria-pressed="counts.has(n.name)"
              @click="tap(n.name)"
            >
              <span class="relative block">
                <span
                  class="photo-print block aspect-square overflow-hidden"
                  :class="{ 'photo-sticker': counts.has(n.name), 'photo-slot': !icon(n) }"
                  :style="stickerStyle(i)"
                >
                  <img
                    v-if="icon(n)"
                    :src="icon(n)!"
                    alt=""
                    loading="lazy"
                    class="size-full object-cover"
                    @error="broken.add(n.resourceId)"
                  />
                  <span v-else class="ink-soft grid size-full place-items-center text-xl">
                    {{ n.name.charAt(0) }}
                  </span>
                </span>
                <span
                  v-if="counts.has(n.name)"
                  class="count-sticker absolute -top-2 -right-1.5 grid min-w-6 rotate-6 place-items-center px-1 text-xs font-bold"
                >
                  <span v-if="single" class="i-ph-check-bold size-3" aria-hidden="true" />
                  <template v-else>{{ counts.get(n.name) }}</template>
                </span>
              </span>
              <span
                class="mt-1.5 block truncate text-xs"
                :class="counts.has(n.name) ? 'font-bold' : ''"
              >
                {{ n.name }}
              </span>
            </button>
          </li>
          <li v-if="!results.length" class="ink-soft col-span-full py-6 text-center text-sm">
            {{
              activeCount || query.trim()
                ? 'No Nikke matches this combination.'
                : 'No Nikke in the list yet.'
            }}
          </li>
        </ul>
      </div>

      <BackToTop :scroller="scroller" />
      <div class="paper relative px-4 py-3 shadow-[0_-6px_10px_-8px_rgb(0_0_0/0.35)]">
        <button type="button" class="btn-save" @click="emit('close')">
          {{ single ? 'Close' : `Done (${picked.length})` }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sheet-scrim {
  animation: scrim-in 200ms ease-out;
}
.sheet-panel {
  animation: sheet-up 280ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes scrim-in {
  from {
    opacity: 0;
  }
}
@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sheet-scrim,
  .sheet-panel {
    animation: none;
  }
}
</style>
