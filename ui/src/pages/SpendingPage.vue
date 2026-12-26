<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

import DayNote from '@/components/DayNote.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import SaveButton from '@/components/SaveButton.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { monthOf, validIdr, validUsd } from '@/services/spending/spendingRows'
import { useSpendingStore } from '@/stores/spendingStore'
import { MONTHS, PLATFORMS, SPENDING_TYPES } from '@/types/spending'
import { wibDay } from '@/utils/wibTimestamp'

const PLATFORM_OPTIONS = PLATFORMS.map((t) => ({ value: t, label: t }))

const store = useSpendingStore()

onMounted(() => store.load())

const type = computed(() => store.entry.type)
const bySsr = computed(() =>
  ['Mission Pass', 'Event Pass', 'Costume Gacha', 'Costume'].includes(type.value),
)
const byMonth = computed(() => ['Mission Pass', 'Event Pass'].includes(type.value))
const byName = computed(() => type.value === 'Music Pack')
// Typed but unusable prices say why Save stays off; a blank one needs no hint.
const badIdr = computed(() => !!store.entry.priceIdr.trim() && !validIdr(store.entry.priceIdr))
const badUsd = computed(() => !!store.entry.priceUsd.trim() && !validUsd(store.entry.priceUsd))
// Valid but implausible: rupiah prices run to tens of thousands, so a tiny one is a missing zero.
const lowIdr = computed(() => validIdr(store.entry.priceIdr) && Number(store.entry.priceIdr) < 1000)
const idrHint = computed(() =>
  badIdr.value
    ? 'Whole rupiah, no dots or commas'
    : lowIdr.value
      ? 'Under 1000, a missing zero?'
      : '',
)

// Names the first thing Save still waits for.
const reason = computed(() => {
  const e = store.entry
  if (!e.type) return 'Pick a type to save.'
  if (bySsr.value && !e.ssr) return 'Pick an SSR to save.'
  if (byName.value && !e.name.trim()) return 'Name the package to save.'
  if (!validIdr(e.priceIdr) || !validUsd(e.priceUsd)) return 'Fix the prices to save.'
  return 'Fill in the rest of the form to save.'
})

// The form keeps its type after a save, so the receipt is eased into view when it is off screen,
// after a beat so the Save press is seen.
const savedNote = ref<InstanceType<typeof StickyNote> | null>(null)
watch(
  () => store.lastSaved,
  async (r) => {
    if (!r) return
    await nextTick()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(
      () =>
        savedNote.value?.$el.scrollIntoView({
          block: 'nearest',
          behavior: calm ? 'auto' : 'smooth',
        }),
      calm ? 0 : 700,
    )
  },
)
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Spending</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <!-- Closed while it saves: the form starts over once the write lands. -->
    <div v-else class="contents" :inert="store.status === 'saving'">
      <!-- Three notes for every type, as on the pull forms: when and what, how much, which package. -->
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Purchase">
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-2">
            <label for="spending-date" class="field-label pt-1">Date</label>
            <input
              id="spending-date"
              v-model="store.entry.date"
              type="date"
              class="input-line w-full"
            />
          </div>
          <div class="flex flex-col gap-2">
            <label for="spending-type" class="field-label pt-1">Type</label>
            <select
              id="spending-type"
              :value="store.entry.type"
              class="input-line w-full"
              @change="store.setType(($event.target as HTMLSelectElement).value)"
            >
              <!-- No type until one is picked, so a stray Save can't log a purchase nobody chose. -->
              <option value="" disabled>Pick a type</option>
              <option v-for="t in SPENDING_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
        </div>
        <!-- A purchase goes by the calendar day in WIB. -->
        <DayNote
          v-model:date="store.entry.date"
          form="spending"
          :day="wibDay"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-2" aria-label="Price">
        <div class="grid grid-cols-2 gap-3">
          <div class="flex flex-col gap-2">
            <label for="spending-idr" class="field-label pt-1">IDR price</label>
            <input
              id="spending-idr"
              v-model="store.entry.priceIdr"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              :aria-invalid="badIdr"
              aria-describedby="spending-idr-hint"
              class="input-line w-full tabular-nums"
            />
            <span id="spending-idr-hint" class="text-accent-ink block min-h-4 text-xs">{{
              idrHint
            }}</span>
          </div>
          <div class="flex flex-col gap-2">
            <label for="spending-usd" class="field-label pt-1">USD price</label>
            <input
              id="spending-usd"
              v-model="store.entry.priceUsd"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              :aria-invalid="badUsd"
              aria-describedby="spending-usd-hint"
              class="input-line w-full tabular-nums"
            />
            <span id="spending-usd-hint" class="text-accent-ink block min-h-4 text-xs">{{
              badUsd ? 'Like 4.99, dot for cents' : ''
            }}</span>
          </div>
        </div>
        <h3 class="field-label pt-2">Platform</h3>
        <TapGroup
          class="platform-row"
          variant="box"
          label="Platform"
          :options="PLATFORM_OPTIONS"
          :selected="store.platform"
          @pick="store.entry.platform = $event as (typeof PLATFORMS)[number]"
        />
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="Package">
        <template v-if="bySsr">
          <h3 class="field-label pt-1">SSR</h3>
          <NikkePicker
            single
            :nikkes="store.pool"
            :model-value="store.entry.ssr ? [store.entry.ssr] : []"
            @update:model-value="store.entry.ssr = $event[0] ?? ''"
          />
        </template>

        <template v-if="byMonth">
          <label for="spending-month" class="field-label pt-2">Month</label>
          <select id="spending-month" v-model="store.entry.month" class="input-line w-full">
            <option value="">From date: {{ monthOf(store.entry.date) || 'none' }}</option>
            <option v-for="m in MONTHS" :key="m" :value="m">{{ m }}</option>
          </select>
        </template>

        <template v-if="byName">
          <label for="spending-name" class="field-label pt-1">Package name</label>
          <input
            id="spending-name"
            v-model="store.entry.name"
            type="text"
            list="spending-names"
            autocomplete="off"
            class="input-line w-full"
          />
          <datalist id="spending-names">
            <option v-for="n in store.pastNames" :key="n" :value="n" />
          </datalist>
        </template>

        <label for="spending-notes" class="field-label" :class="bySsr || byName ? 'pt-2' : 'pt-1'"
          >Notes</label
        >
        <input
          id="spending-notes"
          v-model="store.entry.notes"
          type="text"
          placeholder="Optional"
          class="input-line w-full"
        />

        <!-- The other types show their name in the picks above; the monthly pass has none to show. -->
        <p v-if="type === 'Monthly Pass'" class="pt-2 text-sm">
          <span class="ink-soft">Package:</span> {{ store.name }}
        </p>
      </StickyNote>
    </div>

    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved"
      :key="store.lastSaved"
      ref="savedNote"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-6 scroll-mb-32 self-start text-sm"
    >
      <p class="pt-1">Saved to {{ store.lastSaved }}.</p>
    </StickyNote>

    <div class="savebar">
      <SaveButton :store="store" :reason="reason">Save spending</SaveButton>
    </div>
  </main>
</template>

<style scoped>
/* All four platforms on one line at phone width: the words are long, so trim the chip padding. */
.platform-row {
  flex-wrap: nowrap;
}
.platform-row :deep(.tap-word) {
  min-width: 0;
  padding-inline: 0;
  font-size: 0.8125rem;
}
.platform-row :deep(.tap-label) {
  padding-inline: 3px;
}

#spending-idr[aria-invalid='true'],
#spending-usd[aria-invalid='true'] {
  border-style: dashed;
  border-color: var(--err);
}
</style>
