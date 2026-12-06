<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import GlossText from '@/components/GlossText.vue'
import NikkeSheet from '@/components/nikke/NikkeSheet.vue'
import BreakdownFold from '@/components/stats/BreakdownFold.vue'
import FilterSheet from '@/components/stats/FilterSheet.vue'
import PickSheet from '@/components/stats/PickSheet.vue'
import StickyNote from '@/components/StickyNote.vue'
import { readNikkes } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'
import { CATEGORY_LOOK } from '@/services/stats/categoryLook'
import { fillQuestion } from '@/services/stats/facts'
import type { Fact, Filter } from '@/services/stats/facts'
import { chipText } from '@/services/stats/ranges'
import { sheetsApi } from '@/stores/authStore'
import { usePickerStore } from '@/stores/pickerStore'
import { usePinStore } from '@/stores/pinStore'
import { useStatsStore } from '@/stores/statsStore'
import { NOTE_COLORS } from '@/utils/sticker'

const store = useStatsStore()
const picker = usePickerStore()
const pinStore = usePinStore()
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
// No idle state: the page opens on a random fact, or on the one a pin's Details link names. The
// link's query is dropped once read, so Back still returns to Pinned.
const route = useRoute()
const router = useRouter()
const foldKey = (c: typeof store.card) =>
  c.status === 'idle' ? '' : `${c.fact.id} ${JSON.stringify(c.values)}`
// The card a link opened: its fold starts open.
const linked = ref('')
onMounted(async () => {
  const { fact, ...rest } = route.query
  if (fact !== undefined) router.replace({ query: {} })
  const values = Object.fromEntries(
    Object.entries(rest).filter((e): e is [string, string] => typeof e[1] === 'string'),
  )
  if (typeof fact === 'string' && (await store.open(fact, values))) {
    linked.value = foldKey(store.card)
    return
  }
  if (store.card.status === 'idle') picker.roll()
})
// The page keeps nothing between visits.
onUnmounted(() => {
  store.reset()
  picker.reset()
})

// The card is its category's note; the answer's highlighter and the filter values take the other pastels.
const look = computed(() =>
  store.card.status === 'idle' ? null : CATEGORY_LOOK[store.card.fact.category],
)
const others = computed(() => NOTE_COLORS.filter((c) => c !== look.value?.color))
const marker = computed(() => `var(--note-${others.value[1]})`)
const CHIP_TILT = [-2, 1.5, -1, 2] as const

// A card can be pinned once it has an answer, or none, for its current filters.
const pin = computed(() => {
  const c = store.card
  return c.status === 'ready' || c.status === 'empty' ? { id: c.fact.id, values: c.values } : null
})
const pinned = computed(() => !!pin.value && pinStore.has(pin.value))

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
  <main class="flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pb-10">
    <h2 class="page-title flex items-center gap-3 pt-4">
      Facts
      <span class="emoji-sticker inline-block rotate-12 text-[1.75rem]" aria-hidden="true">🎲</span>
    </h2>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-tape focus" @click="picker.roll()">
        <span class="tape-emoji -rotate-12" aria-hidden="true">🎲</span>Shuffle
      </button>
      <button type="button" class="btn-tape focus" @click="picker.openPicker()">
        <span class="tape-emoji rotate-8" aria-hidden="true">🔍</span>Pick a fact
      </button>
    </div>

    <p v-if="!look" class="ink-soft py-10 text-center">
      <span class="emoji-sticker mr-2 inline-block -rotate-6" aria-hidden="true">📖</span>Opening
      the book…
    </p>
    <StickyNote
      v-else-if="store.card.status !== 'idle'"
      :color="look.color"
      :index="1"
      aria-live="polite"
      class="mt-3 flex flex-col gap-3 !px-4 !pt-6 !pb-4"
    >
      <span
        class="emoji-sticker pointer-events-none absolute -top-5 -right-2 rotate-14 text-[2.5rem]"
        aria-hidden="true"
        >{{ look.emoji }}</span
      >
      <p class="running-head pr-10">
        {{ sources(store.card.fact) }}
        <template v-if="showCategory(store.card.fact)"> · {{ store.card.fact.category }}</template>
      </p>
      <div>
        <h3 class="font-display text-[1.375rem] leading-tight font-semibold text-balance">
          <GlossText :text="store.card.fact.title" />
        </h3>
        <p class="mt-1 text-base leading-snug text-pretty">
          <GlossText :text="fillQuestion(store.card.fact, store.card.values)" />
        </p>
      </div>

      <div
        v-if="store.card.fact.filters && 'options' in store.card"
        ref="chips"
        class="flex flex-wrap gap-x-2 gap-y-1"
      >
        <button
          v-for="(f, i) in store.card.fact.filters"
          :key="f.id"
          type="button"
          class="focus press flex min-h-11 items-center gap-1.5 rounded-[3px] px-1 text-sm"
          :data-id="f.id"
          @click="picker.toggleFilter(f.id)"
        >
          <span class="field-label">{{ f.label }}</span>
          <span
            v-if="store.card.values[f.id] !== undefined"
            class="count-sticker px-2 py-0.5 font-semibold"
            :style="{
              background: `var(--note-${others[i % others.length]})`,
              rotate: `${CHIP_TILT[i % CHIP_TILT.length]}deg`,
            }"
            >{{ chip(f) }}</span
          >
          <span v-else class="pick-me font-semibold">pick ✏️</span>
        </button>
      </div>

      <div class="min-h-14">
        <p v-if="store.card.status === 'loading'" class="py-2">
          <span class="emoji-sticker mr-2 inline-block -rotate-6" aria-hidden="true">📖</span
          >Reading…
        </p>
        <p
          v-else-if="store.card.status === 'ready'"
          class="font-display pt-1 text-[2.5rem] leading-tight font-semibold text-balance break-words tabular-nums"
        >
          <span class="answer-mark" :style="{ '--mark': marker }">{{ store.card.answer }}</span>
        </p>
        <p
          v-if="store.card.status === 'ready' && store.card.breakdown.tied.length"
          class="pt-1 text-sm italic"
        >
          tied with {{ store.card.breakdown.tied.length - 1 }} more
        </p>
        <p
          v-else-if="store.card.status === 'empty'"
          class="font-display pt-1 text-[1.75rem] leading-tight font-semibold"
        >
          No answer
          <span class="emoji-sticker ml-1 inline-block rotate-8" aria-hidden="true">🤷</span>
          <span class="block pt-1 font-[Literata] text-sm font-normal italic">
            Nothing in the sheet matches this combination.
          </span>
        </p>
        <p v-else-if="store.card.status === 'pending'" class="py-2 text-sm italic">
          <span class="emoji-sticker mr-1 inline-block -rotate-8" aria-hidden="true">👆</span>
          Pick the empty filter to see the answer.
        </p>
        <p
          v-else-if="store.card.status === 'error'"
          role="alert"
          class="flex flex-wrap items-center gap-2 text-sm"
        >
          <span class="emoji-sticker" aria-hidden="true">⚠️</span>{{ store.card.error }}
          <button type="button" class="btn-tape focus" @click="store.retry()">
            <span class="tape-emoji rotate-8" aria-hidden="true">🔄</span>Retry
          </button>
        </p>
      </div>

      <BreakdownFold
        v-if="store.card.status === 'ready'"
        :key="foldKey(store.card)"
        :breakdown="store.card.breakdown"
        :open="linked === foldKey(store.card)"
      />

      <div
        v-if="(store.card.fact.filters && 'options' in store.card) || pin"
        class="flex flex-wrap items-center justify-end gap-3"
      >
        <span v-if="pinStore.full && !pinned" class="mr-auto text-xs italic">
          Pins are full. Unpin one first.
        </span>
        <button
          v-if="store.card.fact.filters && 'options' in store.card"
          type="button"
          class="btn-tape focus"
          aria-label="Randomize every filter"
          @click="picker.rollFilters()"
        >
          <span class="tape-emoji -rotate-12" aria-hidden="true">🎲</span>Randomize
        </button>
        <button
          v-if="pin"
          type="button"
          class="btn-tape focus disabled:opacity-45"
          :disabled="pinStore.full && !pinned"
          :aria-pressed="pinned"
          @click="pinStore.toggle(pin)"
        >
          <span class="tape-emoji rotate-8" aria-hidden="true">{{ pinned ? '👋' : '📌' }}</span>{{
            pinned ? 'Unpin' : 'Pin'
          }}
        </button>
      </div>
    </StickyNote>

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

<style scoped>
/* The answer, swiped with a highlighter in another pastel. */
.answer-mark {
  background: linear-gradient(transparent 52%, var(--mark) 52%, var(--mark) 92%, transparent 92%);
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
  padding-inline: 0.15em;
}
/* An unchosen filter wants the eye: the wavy ink underline. */
.pick-me {
  text-decoration: underline wavy;
  text-underline-offset: 4px;
}
</style>
