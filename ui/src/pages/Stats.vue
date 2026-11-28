<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'

import GlossText from '@/components/GlossText.vue'
import NikkeSheet from '@/components/nikke/NikkeSheet.vue'
import FilterSheet from '@/components/stats/FilterSheet.vue'
import PickSheet from '@/components/stats/PickSheet.vue'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { fillQuestion } from '@/services/stats/facts'
import type { Fact, Filter } from '@/services/stats/facts'
import { chipText } from '@/services/stats/ranges'
import { sheetsApi } from '@/stores/authStore'
import { usePickerStore } from '@/stores/pickerStore'
import { useStatsStore } from '@/stores/statsStore'

const store = useStatsStore()
const picker = usePickerStore()
const base = import.meta.env.BASE_URL
// The sheet tabs a fact reads, so Solo Raid and Union Raid facts can't be mistaken for each other.
// The Nikke and costume lists are lookups, so they show only when nothing else is read.
// The category adds nothing when it is the tab's own name (Gear on Gear).
const showCategory = (fact: Fact) =>
  !sources(fact)
    .split(' + ')
    .some((t) => t.toLowerCase() === fact.category.toLowerCase())
const sources = (fact: Fact) => {
  const tabs = [...new Set(fact.reads.map((r) => r.tab.tab))]
  const own = tabs.filter((t) => !t.endsWith('Database'))
  return (own.length ? own : tabs).join(' + ')
}
// The page keeps nothing between visits.
onUnmounted(() => {
  store.reset()
  picker.reset()
})

const chip = (f: Filter) => {
  const v = 'values' in store.card ? store.card.values[f.id] : undefined
  if (v === undefined) return 'Pick'
  return f.kind === 'dateRange' ? chipText(v) : v
}
// The panel took the focus; hand it back to the chip when it closes.
const chips = ref<HTMLElement | null>(null)
async function focusChip(id: string) {
  await nextTick()
  if (!picker.openFilter) chips.value?.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus()
}
function closePanel(id: string) {
  picker.closeFilter()
  focusChip(id)
}
async function pick(id: string, value?: string) {
  await picker.pickFilter(id, value)
  focusChip(id)
}

// The NIKKE filter reuses the portrait picker: the database narrowed to the names the fact offers.
// It is read once, the first time a card needs it; if that fails, the plain list takes over.
const database = ref<Nikke[] | null>(null)
const open = computed(() => {
  const c = store.card
  const id = picker.openFilter
  if (!('options' in c) || !id) return null
  return c.fact.filters?.find((f) => f.id === id) ?? null
})
const portraits = computed(() => {
  const f = open.value
  if (!f || f.id !== 'nikke' || !database.value || !('options' in store.card)) return []
  const names = new Set(store.card.options[f.id])
  return database.value.filter((n) => names.has(n.name))
})
watch(
  () => open.value?.id === 'nikke' && database.value === null,
  async (need) => {
    if (!need) return
    try {
      database.value = await readNikkes(sheetsApi)
    } catch {
      database.value = []
    }
  },
  { immediate: true },
)
// NikkeSheet closes itself right after a pick; the pick has already moved the panel on.
let picked = false
function pickNikke(name: string) {
  picked = true
  pick('nikke', name)
}
function closeNikke() {
  if (picked) picked = false
  else closePanel('nikke')
}
</script>

<template>
  <main class="flex w-full max-w-xl flex-1 flex-col gap-4 px-4">
    <h2 class="page-title py-4">Stats</h2>
    <div class="grid grid-cols-2 gap-3">
      <button type="button" class="btn-line paper" @click="picker.roll()">
        <span
          class="i-ph-shuffle-bold mr-1 inline-block align-[-0.15em]"
          aria-hidden="true"
        />Shuffle
      </button>
      <button type="button" class="btn-line paper" @click="picker.openPicker()">
        <span
          class="i-ph-list-magnifying-glass-bold mr-1 inline-block align-[-0.15em]"
          aria-hidden="true"
        />Pick a fact
      </button>
    </div>

    <!-- Yan stays on stage for every state, so the card reads as her answer. -->
    <div
      class="-mx-4 flex flex-1 flex-col gap-4 overflow-x-clip px-4 pt-4"
      style="background: var(--stage); color: var(--stage-ink)"
    >
      <p
        v-if="store.card.status === 'idle'"
        class="font-shop text-[clamp(3.25rem,17vw,5.5rem)] leading-[0.95] tracking-tight"
      >
        What do you want to<span class="block" style="color: var(--stage-accent)">know?</span>
      </p>
      <section
        v-if="store.card.status !== 'idle'"
        aria-live="polite"
        class="paper border-gold relative flex flex-col gap-3 border-2 border-b-8 p-4"
      >
        <div>
          <h3 class="text-xl leading-tight font-bold text-balance">
            <GlossText :text="store.card.fact.title" />
          </h3>
          <p class="ink-soft mt-1 text-base leading-snug text-pretty">
            <GlossText :text="fillQuestion(store.card.fact, store.card.values)" />
          </p>
        </div>
        <div
          v-if="store.card.fact.filters && 'options' in store.card"
          ref="chips"
          class="flex flex-wrap gap-2"
        >
          <button
            v-for="f in store.card.fact.filters"
            :key="f.id"
            type="button"
            class="btn-line paper"
            :class="
              'values' in store.card &&
              store.card.values[f.id] === undefined &&
              'border-gold border-2'
            "
            :data-id="f.id"
            @click="picker.toggleFilter(f.id)"
          >
            <span class="ink-soft">{{ f.label }}</span> {{ chip(f) }}
          </button>
        </div>
        <button
          v-if="store.card.fact.filters && 'options' in store.card"
          type="button"
          class="btn-line paper self-end"
          aria-label="Randomize every filter"
          @click="picker.rollFilters()"
        >
          <span
            class="i-ph-dice-five-bold mr-1 inline-block align-[-0.15em]"
            aria-hidden="true"
          />Randomize
        </button>
        <p v-if="store.card.status === 'loading'" class="ink-soft py-2">Reading…</p>
        <p
          v-else-if="store.card.status === 'ready'"
          class="border-gold border-t-2 pt-3 text-4xl leading-tight font-bold text-balance break-words tabular-nums"
        >
          {{ store.card.answer }}
        </p>
        <p
          v-else-if="store.card.status === 'empty'"
          class="border-gold border-t-2 pt-3 text-3xl leading-tight font-bold"
        >
          No answer<span class="text-gold">.</span>
          <span class="ink-soft block pt-1 text-sm font-normal">
            Nothing in the sheet matches this combination.
          </span>
        </p>
        <p v-else-if="store.card.status === 'pending'" class="ink-soft py-2 text-sm">
          Pick the highlighted filter to see the answer.
        </p>
        <p v-else-if="store.card.status === 'error'" role="alert" class="text-accent-ink">
          {{ store.card.error }}
          <button type="button" class="btn-line ml-2" @click="store.retry()">Retry</button>
        </p>
        <p class="ink-soft flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span class="rule-ink inline-flex items-center gap-1 border px-2 py-1 font-semibold">
            <span class="i-ph-table-bold inline-block" aria-hidden="true" />{{
              sources(store.card.fact)
            }}
          </span>
          <span v-if="showCategory(store.card.fact)">{{ store.card.fact.category }}</span>
        </p>
      </section>
      <img
        :src="`${base}img/yan-burst.webp`"
        alt=""
        width="1200"
        height="614"
        class="mt-auto -mb-px w-[150%] max-w-none self-center"
      />
    </div>

    <PickSheet />
    <template v-if="open && 'options' in store.card">
      <NikkeSheet
        v-if="portraits.length"
        :nikkes="portraits"
        :picked="store.card.values[open.id] ? [store.card.values[open.id]] : []"
        single
        @pick="pickNikke"
        @unpick="() => {}"
        @clear-all="() => {}"
        @close="closeNikke"
      />
      <FilterSheet
        v-else-if="open.id !== 'nikke' || database !== null"
        :key="open.id"
        :filter="open"
        :options="store.card.options[open.id] ?? []"
        :value="store.card.values[open.id]"
        @pick="(v) => pick(open!.id, v)"
        @close="closePanel(open.id)"
      />
    </template>
  </main>
</template>
