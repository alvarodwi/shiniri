<script setup lang="ts">
import { onMounted } from 'vue'

import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import OvercoreRemark from '@/components/OvercoreRemark.vue'
import SavedStamp from '@/components/SavedStamp.vue'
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
  <div class="flex w-full max-w-xl flex-col gap-4 px-4 pb-24">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Extra</h2>
      <input
        :value="store.entry.date"
        type="date"
        aria-label="Date"
        class="input-line"
        @input="store.setDate(($event.target as HTMLInputElement).value)"
      />
    </div>

    <!-- Only the first read hides the form; a reload after Save keeps it mounted, so focus stays. -->
    <p v-if="store.status === 'loading' && !store.nikkes.length" class="ink-soft py-8">
      Reading the sheet…
    </p>
    <template v-else>
      <TapGroup
        label="Type"
        :options="TYPE_OPTIONS"
        :selected="store.entry.sourceType"
        :cols="2"
        @pick="store.setSourceType($event as (typeof OTHER_TYPES)[number])"
      />

      <template v-if="store.entry.sourceType">
        <div v-if="store.entry.sourceType !== FREE_PULLS" class="flex flex-col gap-1 text-sm">
          <label for="other-info" class="field-label">Info</label>
          <input
            id="other-info"
            v-model="store.entry.sourceInfo"
            type="text"
            placeholder="3.5 Anniv, Step Up 2026, Tutorial"
            autocomplete="off"
            class="input-line"
          />
        </div>

        <section
          v-if="store.entry.sourceType === FREE_PULLS"
          class="flex flex-col gap-1 text-sm"
          aria-label="Rate-up Nikke"
        >
          <h3 class="field-label"><GlossText text="Rate-up" hover /></h3>
          <TapGroup
            v-if="store.locked || store.showAll"
            label="Rate-up pool"
            :options="POOL_OPTIONS"
            :selected="store.showAll ? 'all' : 'live'"
            @pick="store.showAll = $event === 'all'"
          />
          <NikkePicker
            single
            :nikkes="store.rateUpPool"
            :model-value="store.entry.rateUpName ? [store.entry.rateUpName] : []"
            @update:model-value="store.setRateUpName($event[0] ?? '')"
          />
        </section>

        <!-- Where Event takes gems and tix: a free pull is always one pull, so it costs nothing. -->
        <p v-if="store.entry.sourceType === FREE_PULLS" class="ink-soft text-sm tabular-nums">
          1 pull, free.
        </p>

        <template v-if="store.entry.sourceType === GUARANTEED">
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div class="flex flex-col gap-1">
              <label for="other-gems" class="field-label">Gems</label>
              <input
                id="other-gems"
                v-model="store.entry.gems"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="Optional"
                class="input-line"
              />
            </div>
            <div class="flex flex-col gap-1">
              <label for="other-times" class="field-label">Pulls</label>
              <input
                id="other-times"
                v-model="store.entry.times"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                class="input-line"
              />
            </div>
          </div>
          <section class="flex flex-col gap-1 text-sm" aria-label="SSR pulled">
            <h3 class="field-label">SSR pulled</h3>
            <NikkePicker
              :nikkes="store.pool"
              :model-value="store.entry.names"
              @update:model-value="store.entry.names = $event"
            />
            <p class="ink-soft tabular-nums" aria-live="polite">
              SSR: {{ store.entry.names.length }}
            </p>
          </section>
        </template>
        <section
          v-else-if="store.entry.sourceType === FREE_PULLS"
          class="flex flex-col gap-1 text-sm"
          aria-label="SSR pulled"
        >
          <h3 class="field-label">SSR pulled</h3>
          <NikkePicker
            single
            :nikkes="store.hitPool"
            :model-value="store.entry.names"
            :pinned="store.entry.rateUpName"
            @update:model-value="store.entry.names = $event"
          />
        </section>
        <template v-else>
          <section class="flex flex-col gap-1 text-sm" aria-label="Nikke">
            <h3 class="field-label">NIKKE</h3>
            <NikkePicker
              single
              :nikkes="store.pool"
              :model-value="store.entry.names"
              @update:model-value="store.entry.names = $event"
            />
          </section>
          <div class="flex flex-col gap-1 text-sm">
            <label for="other-copies" class="field-label">Copies</label>
            <input
              id="other-copies"
              v-model="store.entry.copies"
              aria-describedby="other-copies-hint"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              class="input-line"
            />
            <p id="other-copies-hint" class="ink-soft">
              1 to {{ MAX_COPIES }} copies, one row each.
            </p>
          </div>
        </template>

        <label class="flex flex-col gap-1 text-sm">
          <span class="field-label">Notes</span>
          <input
            v-model="store.entry.notes"
            type="text"
            placeholder="Optional"
            class="input-line"
          />
        </label>
      </template>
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
