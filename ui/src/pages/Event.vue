<script setup lang="ts">
import { onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import PullSpend from '@/components/PullSpend.vue'
import SideEffectPreview from '@/components/SideEffectPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { GEMS_PER_PULL } from '@/services/gacha/pulls'
import { SPARK } from '@/services/mileage/mileage'
import { useEventStore } from '@/stores/eventStore'
import { RATE_UP_TYPES } from '@/types/event'

// Shown only while a banner is live on the date: its rate-up, or every Nikke.
const POOL_OPTIONS = [
  { value: 'live', label: 'Live banner' },
  { value: 'all', label: 'All Nikke' },
]

const store = useEventStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Event</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <template v-else>
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Banner">
        <label for="event-date" class="field-label pt-1">Date</label>
        <input
          id="event-date"
          :value="store.entry.date"
          type="date"
          class="input-line w-full"
          @input="store.setDate(($event.target as HTMLInputElement).value)"
        />
        <label for="event-type" class="field-label pt-2">Banner type</label>
        <select
          id="event-type"
          :value="store.entry.rateUpType"
          class="input-line w-full"
          @change="store.setRateUpType(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="t in RATE_UP_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-3" aria-label="Rate-up and spend">
        <div class="flex flex-col gap-2">
          <div class="flex items-center justify-between gap-3 pt-1">
            <h3 class="field-label"><GlossText text="Rate-up" hover /></h3>
            <TapGroup
              v-if="store.locked || store.showAll"
              label="Rate-up pool"
              variant="underline"
              :options="POOL_OPTIONS"
              :selected="store.showAll ? 'all' : 'live'"
              @pick="store.showAll = $event === 'all'"
            />
          </div>
          <NikkePicker
            single
            :nikkes="store.pool"
            :model-value="store.entry.rateUpName ? [store.entry.rateUpName] : []"
            @update:model-value="store.setRateUpName($event[0] ?? '')"
          />
        </div>
        <div class="flex flex-col gap-1 pt-1">
          <PullSpend
            id="event"
            v-model:gems="store.entry.gems"
            v-model:tix="store.entry.tix"
            tix-icon="adv_recruit_voucher"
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
                label: 'Advanced vouchers',
                currency: 'adv_recruit_voucher',
                before: store.tix.balance,
                after: store.tixAfter,
                step: 1,
                ready: '{n} pulls ready',
                since: store.tix.since,
                short: 'Not enough vouchers left since the last Profile snapshot.',
              },
            store.mileage &&
              store.mileageAfter !== null && {
                label: 'Gold mileage',
                currency: 'gold_mileage',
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
          :nikkes="store.listPool"
          :model-value="store.entry.names"
          :pinned="store.entry.rateUpName"
          @update:model-value="store.entry.names = $event"
        />
        <p class="ink-soft text-sm tabular-nums" aria-live="polite">
          SSR: {{ store.entry.names.length }}
        </p>
        <label for="event-notes" class="field-label pt-2">Notes</label>
        <input
          id="event-notes"
          v-model="store.entry.notes"
          type="text"
          placeholder="Optional"
          class="input-line w-full"
        />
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
        {{ store.status === 'saving' ? 'Saving…' : 'Save session' }}
      </button>
    </div>
  </div>
</template>
