<script setup lang="ts">
import { onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { MAX_COPIES } from '@/config/limits'
import { useOtherStore } from '@/stores/otherStore'
import { FREE_PULLS, GUARANTEED, OTHER_TYPES } from '@/types/other'

const TYPE_OPTIONS = OTHER_TYPES.map((t) => ({ value: t, label: t }))
// Free Pulls, as on Event: shown only while a banner is live on the date.
const POOL_OPTIONS = [
  { value: 'live', label: 'Live banner' },
  { value: 'all', label: 'All Nikke' },
]

const store = useOtherStore()

onMounted(() => store.load())
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="page-title pt-2 text-center">Extra</h2>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p
      v-if="store.status === 'loading' && !store.nikkes.length"
      role="status"
      class="ink-soft py-8"
    >
      Reading the sheet…
    </p>
    <template v-else>
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Source">
        <label for="other-date" class="field-label pt-1">Date</label>
        <input
          id="other-date"
          :value="store.entry.date"
          type="date"
          class="input-line w-full"
          @input="store.setDate(($event.target as HTMLInputElement).value)"
        />
        <span class="field-label pt-2">Type</span>
        <TapGroup
          label="Type"
          variant="box"
          :options="TYPE_OPTIONS"
          :selected="store.entry.sourceType"
          :cols="2"
          @pick="store.setSourceType($event as (typeof OTHER_TYPES)[number])"
        />
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-2" aria-label="Details">
        <p v-if="!store.entry.sourceType" class="ink-soft pt-1 text-sm">Pick a type first.</p>
        <template v-else-if="store.entry.sourceType === FREE_PULLS">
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
            :nikkes="store.rateUpPool"
            :model-value="store.entry.rateUpName ? [store.entry.rateUpName] : []"
            @update:model-value="store.setRateUpName($event[0] ?? '')"
          />
        </template>
        <template v-else>
          <label for="other-info" class="field-label pt-1">Info</label>
          <input
            id="other-info"
            v-model="store.entry.sourceInfo"
            type="text"
            placeholder="3.5 Anniv, Step Up 2026, Tutorial"
            autocomplete="off"
            class="input-line w-full"
          />
          <div v-if="store.entry.sourceType === GUARANTEED" class="grid grid-cols-2 gap-3 pt-1">
            <div class="flex flex-col gap-2">
              <label for="other-gems" class="field-label pt-1">Gems</label>
              <input
                id="other-gems"
                v-model="store.entry.gems"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="Optional"
                class="input-line w-full"
              />
            </div>
            <div class="flex flex-col gap-2">
              <label for="other-times" class="field-label pt-1">Pulls</label>
              <input
                id="other-times"
                v-model="store.entry.times"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                class="input-line w-full"
              />
            </div>
          </div>
          <template v-else>
            <label for="other-copies" class="field-label pt-2">Copies</label>
            <input
              id="other-copies"
              v-model="store.entry.copies"
              aria-describedby="other-copies-hint"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              class="input-line w-full"
            />
            <p id="other-copies-hint" class="ink-soft text-sm">
              1 to {{ MAX_COPIES }} copies, one row each.
            </p>
          </template>
        </template>
      </StickyNote>

      <StickyNote :index="2" class="mt-5 flex flex-col gap-2" aria-label="Pulled">
        <template v-if="store.entry.sourceType === GUARANTEED">
          <h3 class="field-label pt-1">SSR pulled</h3>
          <NikkePicker
            :nikkes="store.pool"
            :model-value="store.entry.names"
            @update:model-value="store.entry.names = $event"
          />
          <p class="ink-soft text-sm tabular-nums" aria-live="polite">
            SSR: {{ store.entry.names.length }}
          </p>
        </template>
        <template v-else-if="store.entry.sourceType === FREE_PULLS">
          <!-- Where Event takes gems and tix: a free pull is always one pull, so it costs nothing. -->
          <div class="flex items-baseline justify-between gap-3 pt-1">
            <h3 class="field-label">SSR pulled</h3>
            <p class="ink-soft text-sm tabular-nums">1 pull, free.</p>
          </div>
          <NikkePicker
            single
            :nikkes="store.hitPool"
            :model-value="store.entry.names"
            :pinned="store.entry.rateUpName"
            @update:model-value="store.entry.names = $event"
          />
        </template>
        <template v-else-if="store.entry.sourceType">
          <h3 class="field-label pt-1">NIKKE</h3>
          <NikkePicker
            single
            :nikkes="store.pool"
            :model-value="store.entry.names"
            @update:model-value="store.entry.names = $event"
          />
        </template>

        <label
          for="other-notes"
          class="field-label"
          :class="store.entry.sourceType ? 'pt-2' : 'pt-1'"
          >Notes</label
        >
        <input
          id="other-notes"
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
        {{ store.status === 'saving' ? 'Saving…' : 'Save' }}
      </button>
    </div>
  </div>
</template>
