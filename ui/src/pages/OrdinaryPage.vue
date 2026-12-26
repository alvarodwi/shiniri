<script setup lang="ts">
import DayNote from '@/components/DayNote.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import PullSpend from '@/components/PullSpend.vue'
import SaveButton from '@/components/SaveButton.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import { GEMS_PER_PULL } from '@/services/gacha/pulls'
import { SPARK } from '@/services/mileage/mileage'
import { useOrdinaryStore } from '@/stores/ordinaryStore'
import { usePullForm } from '@/stores/pullForm'
import { nikkeReason } from '@/utils/saveReason'

const store = useOrdinaryStore()

usePullForm(store)
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="sr-only">Ordinary</h2>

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
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Session">
        <label for="ordinary-date" class="field-label pt-1">Date</label>
        <input
          id="ordinary-date"
          v-model="store.entry.date"
          type="date"
          class="input-line w-full"
        />
        <DayNote
          v-model:date="store.entry.date"
          form="ordinary"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
        />
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-3" aria-label="Spend">
        <div class="flex flex-col gap-1 pt-1">
          <PullSpend
            id="ordinary"
            v-model:gems="store.entry.gems"
            v-model:tix="store.entry.tix"
            tix-icon="recruit_voucher"
          />
        </div>

        <SideEffectPreview
          :rows="[
            store.gems &&
              store.gemsAfter !== null && {
                label: 'Gems',
                currency: 'gems',
                before: store.gems.balance,
                after: store.gemsAfter,
                step: GEMS_PER_PULL,
                ready: '{n} pulls ready',
                since: store.gems.since,
                short: 'Not enough gems left since the last Profile snapshot.',
              },
            store.tix &&
              store.tixAfter !== null && {
                label: 'Recruit vouchers',
                currency: 'recruit_voucher',
                before: store.tix.balance,
                after: store.tixAfter,
                step: 1,
                ready: '{n} pulls ready',
                since: store.tix.since,
                short: 'Not enough vouchers left since the last Profile snapshot.',
              },
            store.mileage &&
              store.mileageAfter !== null && {
                label: 'Silver mileage',
                currency: 'silver_mileage',
                before: store.mileage.balance,
                after: store.mileageAfter,
                step: SPARK,
                ready: '{n} sparks ready',
                since: store.mileage.since,
              },
          ]"
        />
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="SSR pulled">
        <h3 class="field-label pt-1">SSR pulled</h3>
        <NikkePicker
          :nikkes="store.pool"
          :model-value="store.entry.names"
          @update:model-value="store.entry.names = $event"
        />
        <p class="ink-soft text-sm tabular-nums" aria-live="polite">
          SSR: {{ store.entry.names.length }}
        </p>
        <label for="ordinary-notes" class="field-label pt-2">Notes</label>
        <input
          id="ordinary-notes"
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
        >Save session</SaveButton
      >
    </div>
  </div>
</template>
