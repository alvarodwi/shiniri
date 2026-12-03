<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import TapGroup from '@/components/TapGroup.vue'
import { MAX_COPIES } from '@/config/limits'
import { parseCopies } from '@/services/exchange/exchangeRows'
import { SPARK } from '@/services/mileage/mileage'
import { stageOf } from '@/services/overcore/overcore'
import { useExchangeStore } from '@/stores/exchangeStore'
import { EXCHANGE_SOURCES } from '@/types/exchange'
import type { ExchangeSource } from '@/types/exchange'

// The currency icons are already coloured, so they must never invert.
const SOURCE_OPTIONS = EXCHANGE_SOURCES.map((s) => ({ value: s, label: s, color: true }))
const SOURCE_ICON = {
  'Gold Mileage': 'gold_mileage',
  'Silver Mileage': 'silver_mileage',
  'Union Chip': 'union_chip',
} as const

const store = useExchangeStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Exchange</h2>
      <input v-model="store.entry.date" type="date" aria-label="Date" class="input-line" />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <TapGroup
        label="Source"
        :options="SOURCE_OPTIONS"
        :selected="store.entry.source"
        @pick="store.setSource($event as ExchangeSource)"
      >
        <template #label="{ option }">
          <CurrencyLabel :currency="SOURCE_ICON[option.value as ExchangeSource]"
            ><GlossText :text="option.label" hover
          /></CurrencyLabel>
        </template>
      </TapGroup>

      <section class="flex flex-col gap-1 text-sm" aria-label="Target">
        <h3 class="field-label">Target</h3>
        <NikkePicker
          v-if="store.entry.source"
          single
          :nikkes="store.pool"
          :model-value="store.entry.target ? [store.entry.target] : []"
          @update:model-value="store.entry.target = $event[0] ?? ''"
        />
        <p v-else class="ink-soft">Pick a source first.</p>
      </section>

      <div class="flex flex-col gap-1 text-sm">
        <label for="exchange-copies" class="field-label">Copies</label>
        <input
          id="exchange-copies"
          v-model="store.entry.copies"
          aria-describedby="exchange-copies-hint"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          class="input-line"
        />
        <p id="exchange-copies-hint" class="ink-soft">
          1 to {{ MAX_COPIES }} copies, one row each.
        </p>
        <p
          v-if="store.outcome"
          class="flex flex-wrap items-baseline gap-x-2 pt-1 tabular-nums"
          aria-live="polite"
        >
          <span class="ink-soft">{{ store.entry.target }}</span>
          <span class="font-semibold">{{ stageOf(store.outcome.from) }}</span>
          <span class="i-ph-arrow-right ink-soft self-center" aria-hidden="true" />
          <span class="sr-only">to</span>
          <span class="font-semibold" :class="store.outcome.overcores.length ? 'text-gold' : ''">{{
            stageOf(store.outcome.to)
          }}</span>
        </p>
      </div>

      <p
        v-if="store.outcome?.overcores.length"
        role="status"
        class="border-gold flex items-start gap-2 border-2 px-3 py-2 text-sm"
      >
        <span
          class="i-ph-warning-diamond-duotone text-gold mt-0.5 shrink-0 text-lg"
          aria-hidden="true"
        />
        <span>
          <b>{{ store.outcome.overcores.length }} of {{ parseCopies(store.entry.copies) }}</b>
          {{ store.outcome.overcores.length === 1 ? 'copy goes' : 'copies go' }} past C7 and
          {{ store.outcome.overcores.length === 1 ? 'is' : 'are' }} logged as Overcore.
        </span>
      </p>

      <SideEffectPreview
        v-if="store.spend"
        :label="store.entry.source"
        :currency="store.spend.kind === 'gold' ? 'gold_mileage' : 'silver_mileage'"
        :before="store.spend.before.balance"
        :after="store.spend.after"
        :step="SPARK"
        ready="{n} sparks left"
        :since="store.spend.before.since"
        short="Not enough mileage for this, as far as the sheet knows. Save still works."
      />

      <label class="flex flex-col gap-1 text-sm">
        <span class="field-label">Notes</span>
        <input v-model="store.entry.notes" type="text" placeholder="Optional" class="input-line" />
      </label>
    </template>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-if="store.lastSaved" :key="store.lastSaved"
      >Saved to {{ store.lastSaved }}.</SavedStamp
    >
    <OvercoreRemark v-if="store.remark" :text="store.remark" />

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
