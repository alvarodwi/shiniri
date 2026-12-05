<script setup lang="ts">
import { computed, onMounted } from 'vue'

import NikkePicker from '@/components/nikke/NikkePicker.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { monthOf, validIdr, validUsd } from '@/services/spending/spendingRows'
import { useSpendingStore } from '@/stores/spendingStore'
import { MONTHS, PLATFORMS, SPENDING_TYPES } from '@/types/spending'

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
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Spending</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <template v-else>
      <!-- Three notes for every type, as on the pull forms: when and what, how much, which package. -->
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Purchase">
        <label for="spending-date" class="field-label pt-1">Date</label>
        <input
          id="spending-date"
          v-model="store.entry.date"
          type="date"
          class="input-line w-full"
        />
        <label for="spending-type" class="field-label pt-2">Type</label>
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
              placeholder="79000"
              :aria-invalid="badIdr"
              aria-describedby="spending-idr-hint"
              class="input-line w-full tabular-nums"
            />
            <span v-if="badIdr" id="spending-idr-hint" class="text-accent-ink text-xs">
              Whole rupiah, no dots or commas
            </span>
          </div>
          <div class="flex flex-col gap-2">
            <label for="spending-usd" class="field-label pt-1">USD price</label>
            <input
              id="spending-usd"
              v-model="store.entry.priceUsd"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              placeholder="4.99"
              :aria-invalid="badUsd"
              aria-describedby="spending-usd-hint"
              class="input-line w-full tabular-nums"
            />
            <span v-if="badUsd" id="spending-usd-hint" class="text-accent-ink text-xs">
              Like 4.99, dot for cents
            </span>
          </div>
        </div>
        <TapGroup
          class="pt-2"
          variant="box"
          label="Platform"
          :options="PLATFORM_OPTIONS"
          :selected="store.platform"
          :cols="2"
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

        <p class="pt-2 text-sm" aria-live="polite">
          <span class="ink-soft">Package:</span> {{ store.name || '…' }}
        </p>
      </StickyNote>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved"
      :key="store.lastSaved"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-6 self-start text-sm"
    >
      <p class="pt-1">Saved to {{ store.lastSaved }}.</p>
    </StickyNote>

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
