<script setup lang="ts">
import DayNote from '@/components/DayNote.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import RateUpPicker from '@/components/RateUpPicker.vue'
import SaveButton from '@/components/SaveButton.vue'
import StickyNote from '@/components/StickyNote.vue'
import { MAX_COPIES } from '@/config/limits'
import { infoSuggestions } from '@/services/other/otherRows'
import { useOtherStore } from '@/stores/otherStore'
import { usePullForm } from '@/stores/pullForm'
import { FREE_PULLS, GUARANTEED, OTHER_TYPES } from '@/types/other'
import { nikkeReason } from '@/utils/saveReason'

const store = useOtherStore()

usePullForm(store)
</script>

<template>
  <div class="flex w-full max-w-xl flex-col px-4 pb-32">
    <h2 class="sr-only">Extra</h2>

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
      <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Source">
        <label for="other-date" class="field-label pt-1">Date</label>
        <input
          id="other-date"
          :value="store.entry.date"
          type="date"
          class="input-line w-full"
          @input="store.setDate(($event.target as HTMLInputElement).value)"
        />
        <DayNote
          :date="store.entry.date"
          form="other"
          :dirty="store.isDirty"
          :saving="store.status === 'saving'"
          @update:date="store.setDate"
        />
        <label for="other-type" class="field-label pt-2">Type</label>
        <select
          id="other-type"
          :value="store.entry.sourceType"
          class="input-line w-full"
          @change="store.setSourceType(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="t in OTHER_TYPES" :key="t" :value="t">{{ t }}</option>
        </select>
      </StickyNote>

      <StickyNote :index="1" class="mt-5 flex flex-col gap-2" aria-label="Details">
        <template v-if="store.entry.sourceType === FREE_PULLS">
          <RateUpPicker
            v-model:show-all="store.showAll"
            :pool="store.rateUpPool"
            :name="store.entry.rateUpName"
            :locked="store.locked"
            @pick="store.setRateUpName"
          />
        </template>
        <template v-else>
          <label for="other-info" class="field-label pt-1">Info</label>
          <input
            id="other-info"
            v-model="store.entry.sourceInfo"
            type="text"
            list="other-infos"
            placeholder="3.5 Anniv, Step Up 2026, Tutorial"
            autocomplete="off"
            class="input-line w-full"
          />
          <datalist id="other-infos">
            <option
              v-for="s in infoSuggestions(store.entry.sourceType, store.entry.date)"
              :key="s"
              :value="s"
            />
          </datalist>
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
        <template v-else>
          <h3 class="field-label pt-1">NIKKE</h3>
          <NikkePicker
            single
            :nikkes="store.pool"
            :model-value="store.entry.names"
            @update:model-value="store.entry.names = $event"
          />
        </template>

        <label for="other-notes" class="field-label pt-2">Notes</label>
        <input
          id="other-notes"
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
        >Save extra</SaveButton
      >
    </div>
  </div>
</template>
