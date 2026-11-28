<script setup lang="ts">
import { ref } from 'vue'

import GearGrid from './GearGrid.vue'
import ModuleTaps from './ModuleTaps.vue'

import { bossArt } from '@/components/gear/art'
import { needsGear } from '@/services/anomaly/anomalyRows'
import { BOSSES, DROP_TYPE } from '@/types/anomaly'
import type { AnomalyRun, RunDefaults } from '@/types/anomaly'
import type { Slot } from '@/types/gear'

const props = defineProps<{ run: AnomalyRun; index: number }>()
const emit = defineEmits<{
  defaults: [patch: Partial<RunDefaults>]
  update: [patch: Partial<AnomalyRun>]
}>()

const noteOpen = ref(props.run.note !== '')
</script>

<template>
  <section class="rule flex flex-col gap-4 border-b py-5" :aria-label="`Run ${index + 1}`">
    <span class="font-shop text-xl">#{{ index + 1 }}</span>

    <div role="group" aria-label="Boss" class="grid grid-cols-5 gap-2">
      <button
        v-for="b in BOSSES"
        :key="b"
        type="button"
        :aria-label="b"
        :aria-pressed="run.boss === b"
        class="focus press flex flex-col items-center gap-1 text-[11px]"
        :class="run.boss === b ? 'font-bold' : 'opacity-60'"
        @click="emit('defaults', { boss: b })"
      >
        <img
          :src="bossArt(b)"
          alt=""
          class="aspect-square w-full border-2 object-cover"
          :class="run.boss === b ? 'border-[var(--pick)]' : 'border-transparent'"
        />
        <span class="h-3 leading-3">{{ run.boss === b ? b.split(' ')[0] : '' }}</span>
      </button>
    </div>

    <div class="flex flex-col gap-2">
      <label :for="`stage-${index}`" class="text-sm font-semibold">
        Stage <span class="tabular-nums">{{ run.stage }}</span>
      </label>
      <div class="flex items-center gap-3 text-sm tabular-nums">
        1
        <input
          :id="`stage-${index}`"
          type="range"
          min="1"
          max="9"
          step="1"
          :value="run.stage"
          class="focus h-11 flex-1 accent-[var(--pick)]"
          @input="emit('defaults', { stage: Number(($event.target as HTMLInputElement).value) })"
        />
        9
      </div>
    </div>
    <label v-if="run.stage !== 9" class="flex min-h-11 items-center gap-2 text-sm">
      <input
        type="checkbox"
        class="size-5"
        :checked="run.dropped"
        @change="emit('update', { dropped: ($event.target as HTMLInputElement).checked })"
      />
      Dropped
    </label>

    <ModuleTaps
      :model-value="run.modules"
      @update:model-value="emit('update', { modules: $event })"
    />

    <GearGrid
      v-if="needsGear(run)"
      :model-value="run.gear"
      :piece="DROP_TYPE[run.boss] as Slot"
      @update:model-value="emit('update', { gear: $event })"
    />

    <button
      v-if="!noteOpen"
      type="button"
      class="focus ink-soft self-start text-sm underline"
      @click="noteOpen = true"
    >
      Add note
    </button>
    <input
      v-else
      type="text"
      class="focus rule-ink paper min-h-11 border px-2"
      placeholder="Note (event, update, anything unusual)"
      aria-label="Note"
      :value="run.note"
      @input="emit('update', { note: ($event.target as HTMLInputElement).value })"
    />
  </section>
</template>
