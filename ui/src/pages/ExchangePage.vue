<script setup lang="ts">
import DayNote from '@/components/DayNote.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SaveButton from '@/components/SaveButton.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import { MAX_COPIES } from '@/config/limits'
import { parseCopies } from '@/services/exchange/exchangeRows'
import { SPARK } from '@/services/mileage/mileage'
import { stageOf } from '@/services/overcore/overcore'
import { useExchangeStore } from '@/stores/exchangeStore'
import { usePullForm } from '@/stores/pullForm'
import { EXCHANGE_SOURCES } from '@/types/exchange'
import type { ExchangeSource } from '@/types/exchange'
import { nikkeReason } from '@/utils/saveReason'

const SOURCE_ICON = {
  'Gold Mileage': 'gold_mileage',
  'Silver Mileage': 'silver_mileage',
  'Union Chip': 'union_chip',
  // Its points come from Ordinary Recruit.
  'Bonus Recruit': 'recruit_voucher',
} as const

const store = useExchangeStore()
const base = import.meta.env.BASE_URL

usePullForm(store)
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="sr-only">Exchange</h2>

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
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Exchange">
        <label for="exchange-date" class="field-label pt-1">Date</label>
        <input
          id="exchange-date"
          v-model="store.entry.date"
          type="date"
          class="input-line w-full"
        />
        <DayNote
          v-model:date="store.entry.date"
          form="exchange"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
        <label for="exchange-source" class="field-label pt-2">Source</label>
        <!-- A native select can't hold images, so the picked source's icon sits inside the field. -->
        <div class="relative">
          <img
            :src="`${base}img/items/currencies/${SOURCE_ICON[store.entry.source as ExchangeSource]}.webp`"
            alt=""
            class="pointer-events-none absolute top-1/2 left-2 size-6 -translate-y-1/2"
          />
          <select
            id="exchange-source"
            :value="store.entry.source"
            class="input-line w-full pl-10"
            @change="store.setSource(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="s in EXCHANGE_SOURCES" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>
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
        </div>

        <SideEffectPreview
          :rows="[
            store.spend && {
              label: store.entry.source,
              currency: store.spend.kind === 'gold' ? 'gold_mileage' : 'silver_mileage',
              before: store.spend.before.balance,
              after: store.spend.after,
              step: SPARK,
              ready: '{n} sparks left',
              since: store.spend.before.since,
              short: 'Not enough mileage for this, as far as the sheet knows. Save still works.',
            },
          ]"
        />
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="Target">
        <h3 class="field-label pt-1">Target</h3>
        <NikkePicker
          single
          :nikkes="store.pool"
          :model-value="store.entry.target ? [store.entry.target] : []"
          @update:model-value="store.entry.target = $event[0] ?? ''"
        />
        <p
          v-if="store.outcome"
          class="flex flex-wrap items-baseline gap-x-2 text-sm tabular-nums"
          aria-live="polite"
        >
          <span class="ink-soft">{{ store.entry.target }}</span>
          <span class="font-semibold">{{ stageOf(store.outcome.from) }}</span>
          <span class="i-ph-arrow-right ink-soft self-center" aria-hidden="true" />
          <span class="sr-only">to</span>
          <span class="font-semibold">{{ stageOf(store.outcome.to) }}</span>
        </p>
        <!-- A heads-up in the note's own ink: a ⚠️ sticker and the count under a proofreader's wavy line. -->
        <p
          v-if="store.outcome?.overcores.length"
          role="status"
          class="flex items-baseline gap-2 text-sm leading-relaxed"
        >
          <span class="emoji-sticker -rotate-8" aria-hidden="true">⚠️</span>
          <span>
            <b
              class="tabular-nums underline decoration-wavy decoration-[1.5px] underline-offset-[4px]"
              >{{ store.outcome.overcores.length }} of {{ parseCopies(store.entry.copies) }}</b
            >
            {{ store.outcome.overcores.length === 1 ? 'copy goes' : 'copies go' }} past C7 and
            {{ store.outcome.overcores.length === 1 ? 'is' : 'are' }} logged as Overcore.
          </span>
        </p>
        <label for="exchange-notes" class="field-label pt-2">Notes</label>
        <input
          id="exchange-notes"
          v-model="store.entry.notes"
          type="text"
          placeholder="Optional"
          class="input-line w-full"
        />
      </StickyNote>
    </div>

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
      <SaveButton :store="store" :reason="nikkeReason(store)" :saved="!!store.lastSaved"
        >Save exchange</SaveButton
      >
    </div>
  </div>
</template>
