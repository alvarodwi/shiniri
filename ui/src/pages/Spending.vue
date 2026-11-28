<script setup lang="ts">
import { computed, onMounted } from 'vue'

import NikkePicker from '@/components/nikke/NikkePicker.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import TapGroup from '@/components/TapGroup.vue'
import { monthOf, validIdr, validUsd } from '@/services/spending/spendingRows'
import { useSpendingStore } from '@/stores/spendingStore'
import { MONTHS, PLATFORMS, SPENDING_TYPES } from '@/types/spending'

const TYPE_OPTIONS = SPENDING_TYPES.map((t) => ({ value: t, label: t }))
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
  <main class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Spending</h2>
      <input v-model="store.entry.date" type="date" aria-label="Purchase date" class="input-line" />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <TapGroup
        label="Type"
        :options="TYPE_OPTIONS"
        :selected="type"
        :cols="2"
        @pick="store.setType($event as (typeof SPENDING_TYPES)[number])"
      />

      <template v-if="type">
        <section v-if="bySsr" class="flex flex-col gap-1 text-sm" aria-label="SSR">
          <h3 class="field-label">SSR</h3>
          <NikkePicker
            single
            :nikkes="store.pool"
            :model-value="store.entry.ssr ? [store.entry.ssr] : []"
            @update:model-value="store.entry.ssr = $event[0] ?? ''"
          />
        </section>

        <label v-if="byMonth" class="flex flex-col gap-1 self-start text-sm">
          <span class="field-label">Month</span>
          <select v-model="store.entry.month" class="input-line">
            <option value="">From date: {{ monthOf(store.entry.date) || 'none' }}</option>
            <option v-for="m in MONTHS" :key="m" :value="m">{{ m }}</option>
          </select>
        </label>

        <div v-if="byName" class="flex flex-col gap-1 text-sm">
          <label for="spending-name" class="field-label">Package name</label>
          <input
            id="spending-name"
            v-model="store.entry.name"
            type="text"
            list="spending-names"
            autocomplete="off"
            class="input-line"
          />
          <datalist id="spending-names">
            <option v-for="n in store.pastNames" :key="n" :value="n" />
          </datalist>
        </div>

        <div class="flex flex-wrap gap-3 text-sm">
          <div class="flex flex-col gap-1">
            <label for="spending-idr" class="field-label">IDR price</label>
            <input
              id="spending-idr"
              v-model="store.entry.priceIdr"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              placeholder="79000"
              :aria-invalid="badIdr"
              aria-describedby="spending-idr-hint"
              class="input-line w-32"
            />
            <span v-if="badIdr" id="spending-idr-hint" class="text-accent-ink text-xs">
              Whole rupiah, no dots or commas
            </span>
          </div>
          <div class="flex flex-col gap-1">
            <label for="spending-usd" class="field-label">USD price</label>
            <input
              id="spending-usd"
              v-model="store.entry.priceUsd"
              type="text"
              inputmode="decimal"
              autocomplete="off"
              placeholder="4.99"
              :aria-invalid="badUsd"
              aria-describedby="spending-usd-hint"
              class="input-line w-28"
            />
            <span v-if="badUsd" id="spending-usd-hint" class="text-accent-ink text-xs">
              Like 4.99, dot for cents
            </span>
          </div>
        </div>

        <TapGroup
          label="Platform"
          :options="PLATFORM_OPTIONS"
          :selected="store.platform"
          :cols="2"
          @pick="store.entry.platform = $event as (typeof PLATFORMS)[number]"
        />

        <label class="flex flex-col gap-1 text-sm">
          <span class="field-label">Notes</span>
          <input
            v-model="store.entry.notes"
            type="text"
            placeholder="Optional"
            class="input-line"
          />
        </label>

        <p class="text-sm"><span class="ink-soft">Package:</span> {{ store.name || '…' }}</p>
      </template>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved"
      >Saved to {{ store.lastSaved }}.</SavedStamp
    >

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </main>
</template>
