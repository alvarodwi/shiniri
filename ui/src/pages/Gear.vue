<script setup lang="ts">
import { computed } from 'vue'

import GearCard from '@/components/gear/GearCard.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import TapGroup from '@/components/TapGroup.vue'
import { GEAR_MAX_ITEMS } from '@/config/limits'
import { useGearStore } from '@/stores/gearStore'
import { GEAR_SOURCES } from '@/types/gear'
import type { GearSource } from '@/types/gear'

// Every source starts with "Manufacturer"; the row drops it so each label fits one line on a phone.
const SOURCE_OPTIONS = Object.entries(GEAR_SOURCES).map(([value, label]) => ({
  value,
  label: label.replace('Manufacturer ', ''),
}))

const store = useGearStore()

const saveHint = computed(() =>
  !store.date
    ? 'Pick a date to save.'
    : store.firstIncomplete
      ? `Finish item ${store.firstIncomplete} to save.`
      : '',
)

// Arms is gacha (log what came out); a Selection Box is a choice (log what was picked).
const HINTS: Record<GearSource, string> = {
  arms: 'Gacha: log exactly what each Arms gave you.',
  box: 'Your pick: make sure each one is what you actually chose in the box.',
  furnace: 'One card per attempt: pick the target, both sacrifices, then the result.',
}

// Writing the clamped value back keeps the box in sync even when the store value didn't change.
function setCountFrom(input: HTMLInputElement) {
  store.setCount(Number(input.value))
  input.value = String(store.count)
}
</script>

<template>
  <main class="flex w-full max-w-xl flex-col px-4 pb-32">
    <div class="flex flex-wrap items-center gap-3 pt-4">
      <h2 class="page-title">Gear</h2>
      <input v-model="store.date" type="date" aria-label="Date" class="input-line" />
    </div>
    <label class="flex flex-col gap-1 py-4 text-sm">
      <span class="field-label">Items</span>
      <input
        :value="store.count"
        type="number"
        min="1"
        :max="GEAR_MAX_ITEMS"
        class="input-line"
        @change="setCountFrom($event.target as HTMLInputElement)"
      />
    </label>

    <div class="flex flex-col gap-1 text-sm">
      <span class="field-label">Manufacturer source</span>
      <TapGroup
        label="Manufacturer source"
        :options="SOURCE_OPTIONS"
        :selected="store.source"
        @pick="store.setSource($event as GearSource)"
      />
    </div>

    <p class="ink-soft pt-3 text-sm">{{ HINTS[store.source] }}</p>

    <GearCard
      v-for="(card, i) in store.activeCards"
      :key="i"
      :card="card"
      :index="i"
      :source="store.source"
      @update="store.setCard(i, $event)"
    />

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <SavedStamp v-for="saved in store.lastSaved" :key="saved.updatedRange"
      >Saved {{ saved.count }} rows to {{ saved.updatedRange }}.</SavedStamp
    >

    <div class="savebar">
      <p v-if="saveHint" id="save-hint" class="ink-soft pb-2 text-center text-sm">{{ saveHint }}</p>
      <button
        type="button"
        class="btn-save"
        :aria-describedby="saveHint ? 'save-hint' : undefined"
        :disabled="!store.canSave"
        @click="store.save()"
      >
        {{
          store.status === 'saving'
            ? 'Saving…'
            : `Save ${store.count} ${store.count === 1 ? 'item' : 'items'}`
        }}
      </button>
    </div>
  </main>
</template>
