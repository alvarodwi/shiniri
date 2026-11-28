<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import BackToTop from '@/components/BackToTop.vue'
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

// The picker's bottom sheet: a portrait grid with search and attribute filters, selected like
// photos in a gallery. In multi mode a tap adds one more (the badge counts repeats) and the tray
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
// Three lines on a phone: the 9 + 8 + 6 chips of the five attributes.
const ROWS: FilterKey[][] = [['manufacturer', 'burst'], ['class', 'element'], ['weapon']]
const rows = computed(() =>
  ROWS.map((keys) => keys.map((key) => ({ key, options: attrOptions(props.nikkes, key) }))),
)
// A chip nobody matches under the current combination is dimmed, unless it is already on (so it can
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

// The attribute glyphs are white: inverted on paper, and again on the selected fill in dark mode.
const CHIP = 'focus press rule grid size-[30px] place-items-center border text-sm font-bold'
// Element icons are already coloured, so they are never inverted.
const chipOn = (key: FilterKey, on: boolean) =>
  key === 'element'
    ? on
      ? 'tap-pick'
      : ''
    : on
      ? 'tap-pick dark:[&_img]:invert'
      : '[&_img]:invert dark:[&_img]:invert-0'
</script>

<template>
  <div
    class="sheet-scrim fixed inset-0 z-50 flex items-end bg-black/50"
    @click.self="emit('close')"
  >
    <div
      ref="dialog"
      tabindex="-1"
      role="dialog"
      aria-modal="true"
      aria-label="Pick Nikke"
      class="sheet-panel paper ink border-gold relative mx-auto flex h-[88dvh] w-full max-w-xl flex-col border-t-2 outline-none"
      @keydown.esc="emit('close')"
    >
      <div class="px-4 pt-3 pb-2">
        <div class="flex items-center justify-between gap-2">
          <h3 v-if="single" class="font-shop text-lg tracking-wide">Pick Nikke</h3>
          <h3 v-else class="font-shop text-lg tracking-wide tabular-nums" aria-live="polite">
            Selected ({{ picked.length }})
          </h3>
          <button
            v-if="!single"
            type="button"
            class="btn-line"
            :disabled="!picked.length"
            @click="emit('clearAll')"
          >
            Clear all
          </button>
        </div>
        <ul
          v-if="!single && picked.length"
          class="flex h-[4.5rem] gap-2 overflow-x-auto pt-1"
          aria-label="Picked Nikkes"
        >
          <li v-for="(name, i) in picked" :key="i" class="w-12 shrink-0">
            <button
              type="button"
              class="focus press block w-full text-left"
              :aria-label="`Remove ${name}`"
              :title="`Remove ${name}`"
              @click="emit('unpick', i)"
            >
              <span class="rule-ink relative block size-12 overflow-hidden border">
                <img
                  v-if="trayIcon(name)"
                  :src="trayIcon(name)!"
                  alt=""
                  class="size-full object-cover"
                />
                <span v-else class="grid size-full place-items-center">{{ name.charAt(0) }}</span>
                <span class="tap-on absolute top-0 right-0 px-1 text-xs leading-4">×</span>
              </span>
              <span class="block truncate text-xs">{{ name }}</span>
            </button>
          </li>
        </ul>
        <p v-else-if="!single" class="ink-soft pt-1 text-sm">Tap a portrait to add it.</p>
      </div>

      <!-- Everything between the selection and Done scrolls as one, so a short phone never loses the
           grid: the search sticks, the filters scroll away. -->
      <div ref="scroller" class="rule-ink min-h-0 grow overflow-y-auto border-t-2">
        <div class="paper sticky top-0 z-10 px-4 pt-2 pb-1">
          <input
            v-model="query"
            type="search"
            autocomplete="off"
            aria-label="Search Nikke"
            placeholder="Search name"
            class="focus rule-ink paper min-h-11 w-full border px-2"
            @keydown.enter="onEnter"
          />
        </div>

        <!-- Each attribute is a run of icons with its name floating above, like ruby text. -->
        <div class="flex flex-col gap-1 px-4 pt-1 text-sm" role="toolbar" aria-label="Filters">
          <div v-for="(row, r) in rows" :key="r" class="flex flex-wrap gap-x-2">
            <div v-for="g in row" :key="g.key" role="group" :aria-label="g.key">
              <div class="ink-soft text-[10px] leading-3 capitalize">{{ g.key }}</div>
              <div class="flex gap-1">
                <button
                  v-for="v in g.options"
                  :key="v"
                  type="button"
                  :aria-label="attrLabel(g.key, v)"
                  :title="attrLabel(g.key, v)"
                  :aria-pressed="filters[g.key].includes(v)"
                  :class="[
                    CHIP,
                    chipOn(g.key, filters[g.key].includes(v)),
                    dead(g.key, v) ? 'opacity-35' : '',
                  ]"
                  @click="toggle(g.key, v)"
                >
                  <img :src="attrIcon(g.key, v)" alt="" class="size-5 object-contain" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <p class="ink-soft flex items-center justify-between px-4 text-sm" role="status">
          <span class="tabular-nums">{{ results.length }} of {{ nikkes.length }}</span>
          <button
            v-if="activeCount || query"
            type="button"
            class="focus min-h-11 underline"
            @click="clear"
          >
            Clear filters
          </button>
        </p>

        <ul class="grid grid-cols-4 content-start gap-2 px-4 pb-4 sm:grid-cols-5">
          <li v-for="n in results" :key="n.nameCode">
            <button
              type="button"
              class="focus press group relative block w-full text-left"
              :aria-pressed="counts.has(n.name)"
              @click="tap(n.name)"
            >
              <span
                class="paper relative block aspect-square overflow-hidden border-2"
                :class="counts.has(n.name) ? 'border-[var(--pick)]' : 'rule'"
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
                <span
                  v-if="counts.has(n.name)"
                  class="tap-pick absolute top-0 right-0 grid min-w-6 place-items-center px-1 text-xs font-bold tabular-nums"
                >
                  {{ single ? '✓' : counts.get(n.name) }}
                </span>
              </span>
              <span
                class="mt-0.5 block truncate text-xs"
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
      <div class="rule-ink border-t-2 px-4 py-2">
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
