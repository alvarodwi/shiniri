<script setup lang="ts">
import { computed } from 'vue'

import GearCard from '@/components/gear/GearCard.vue'
import StickyNote from '@/components/StickyNote.vue'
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
    <header class="flex flex-col gap-1 pt-4">
      <p class="running-head flex justify-between tabular-nums">
        <span>Journal</span><span>{{ store.date }}</span>
      </p>
      <h2 class="page-title text-center">Gear</h2>
    </header>

    <StickyNote :index="0" class="mt-5 flex flex-col gap-2" aria-label="Day">
      <label for="gear-date" class="field-label pt-1">Date</label>
      <input id="gear-date" v-model="store.date" type="date" class="input-line w-full" />
      <label for="gear-count" class="field-label pt-2">Items</label>
      <input
        id="gear-count"
        :value="store.count"
        type="number"
        min="1"
        :max="GEAR_MAX_ITEMS"
        class="input-line w-full"
        @change="setCountFrom($event.target as HTMLInputElement)"
      />
      <span class="field-label pt-2">Manufacturer source</span>
      <TapGroup
        label="Manufacturer source"
        variant="box"
        :options="SOURCE_OPTIONS"
        :selected="store.source"
        @pick="store.setSource($event as GearSource)"
      />
      <p class="pt-1 pb-1 text-sm italic">{{ HINTS[store.source] }}</p>
    </StickyNote>

    <div class="flex flex-col gap-5 pt-6">
      <GearCard
        v-for="(card, i) in store.activeCards"
        :key="i"
        :card="card"
        :index="i"
        :source="store.source"
        @update="store.setCard(i, $event)"
      />
    </div>

    <p v-if="store.error" role="alert" class="text-accent-ink py-3">{{ store.error }}</p>
    <!-- The last save, as a pencilled apricot note; the key replays the stick-on per save. -->
    <StickyNote
      v-if="store.lastSaved.length"
      :key="store.lastSaved[0]!.updatedRange"
      color="apricot"
      remark
      role="status"
      class="stick-on font-hand mt-6 self-start text-sm"
    >
      <p v-for="saved in store.lastSaved" :key="saved.updatedRange" class="pt-1">
        Saved {{ saved.count }} rows to {{ saved.updatedRange }}.
      </p>
    </StickyNote>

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
