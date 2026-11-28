<script setup lang="ts">
import { computed } from 'vue'

import GearCard from '@/components/gear/GearCard.vue'
import SavedStamp from '@/components/SavedStamp.vue'
import { GEAR_MAX_ITEMS } from '@/config/limits'
import { useGearStore } from '@/stores/gearStore'
import { GEAR_SOURCES } from '@/types/gear'
import type { GearSource } from '@/types/gear'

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
    <div class="flex flex-wrap items-center gap-3 py-4">
      <h2 class="page-title">Gear</h2>
      <input
        v-model="store.date"
        type="date"
        aria-label="Date"
        class="focus rule-ink paper min-h-11 border px-2"
      />
      <label class="flex min-h-11 items-center gap-2 text-sm">
        <span class="field-label">Items</span>
        <input
          :value="store.count"
          type="number"
          min="1"
          :max="GEAR_MAX_ITEMS"
          class="focus rule-ink paper min-h-11 w-16 border px-2 text-center"
          @change="setCountFrom($event.target as HTMLInputElement)"
        />
      </label>
    </div>

    <div role="group" aria-label="Source" class="grid grid-cols-3 gap-1">
      <button
        v-for="(label, key) in GEAR_SOURCES"
        :key="key"
        type="button"
        :aria-pressed="store.source === key"
        class="focus press rule min-h-11 border px-1 text-sm font-semibold"
        :class="store.source === key ? 'tap-pick' : ''"
        @click="store.setSource(key)"
      >
        {{ label }}
      </button>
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
