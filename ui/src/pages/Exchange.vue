<script setup lang="ts">
import { onMounted } from 'vue'

import CurrencyLabel from '@/components/CurrencyLabel.vue'
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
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
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Exchange</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <template v-else>
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Exchange">
        <label for="exchange-date" class="field-label pt-1">Date</label>
        <input
          id="exchange-date"
          v-model="store.entry.date"
          type="date"
          class="input-line w-full"
        />
        <span class="field-label pt-2">Source</span>
        <TapGroup
          label="Source"
          variant="box"
          :options="SOURCE_OPTIONS"
          :selected="store.entry.source"
          :cols="2"
          @pick="store.setSource($event as ExchangeSource)"
        >
          <template #label="{ option }">
            <CurrencyLabel
              class="whitespace-nowrap"
              :currency="SOURCE_ICON[option.value as ExchangeSource]"
              ><GlossText :text="option.label" hover
            /></CurrencyLabel>
          </template>
        </TapGroup>
        <h3 class="field-label pt-2">Target</h3>
        <NikkePicker
          v-if="store.entry.source"
          single
          :nikkes="store.pool"
          :model-value="store.entry.target ? [store.entry.target] : []"
          @update:model-value="store.entry.target = $event[0] ?? ''"
        />
        <p v-else class="ink-soft text-sm">Pick a source first.</p>
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-3" aria-label="Copies">
        <div class="flex flex-col gap-2">
          <label for="exchange-copies" class="field-label pt-1">Copies</label>
          <input
            id="exchange-copies"
            v-model="store.entry.copies"
            aria-describedby="exchange-copies-hint"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            class="input-line w-full"
          />
          <p id="exchange-copies-hint" class="ink-soft text-sm">
            1 to {{ MAX_COPIES }} copies, one row each.
          </p>
          <p
            v-if="store.outcome"
            class="flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums"
            aria-live="polite"
          >
            <span class="ink-soft">{{ store.entry.target }}</span>
            <span class="font-semibold">{{ stageOf(store.outcome.from) }}</span>
            <span class="i-ph-arrow-right ink-soft self-center" aria-hidden="true" />
            <span class="sr-only">to</span>
            <span
              class="font-semibold"
              :class="store.outcome.overcores.length ? 'text-gold' : ''"
              >{{ stageOf(store.outcome.to) }}</span
            >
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

        <div class="flex flex-col gap-2">
          <label for="exchange-notes" class="field-label pt-1">Notes</label>
          <input
            id="exchange-notes"
            v-model="store.entry.notes"
            type="text"
            placeholder="Optional"
            class="input-line w-full"
          />
        </div>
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
    <OvercoreRemark v-if="store.remark" class="mt-4" :text="store.remark" />

    <div class="savebar">
      <button type="button" class="btn-save" :disabled="!store.canSave" @click="store.save()">
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
