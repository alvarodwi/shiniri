<script setup lang="ts">
import { ref } from 'vue'

import GearGrid from './GearGrid.vue'
import ModuleTaps from './ModuleTaps.vue'

import { bossArt } from '@/components/gear/art'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { needsGear } from '@/services/anomaly/anomalyRows'
import { BOSSES, DROP_TYPE } from '@/types/anomaly'
import type { AnomalyRun, RunDefaults } from '@/types/anomaly'
import type { Slot } from '@/types/gear'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{ run: AnomalyRun; index: number }>()
const emit = defineEmits<{
  defaults: [patch: Partial<RunDefaults>]
  update: [patch: Partial<AnomalyRun>]
}>()

const noteOpen = ref(props.run.note !== '')
const BOSS_OPTIONS = BOSSES.map((b) => ({ value: b, label: b }))
</script>

<template>
  <!-- The Day note is yellow, so runs start one colour along. -->
  <StickyNote :index="index + 1" class="flex flex-col gap-4" :aria-label="`Run ${index + 1}`">
    <!-- Boss and stage carry forward to later runs, so they sit closed behind a summary. -->
    <details class="set-once">
      <summary class="focus flex min-h-14 cursor-pointer items-center gap-3">
        <span class="font-display w-8 text-xl tabular-nums">#{{ index + 1 }}</span>
        <img
          :src="bossArt(run.boss)"
          alt=""
          class="sticker -my-2 me-1 size-13 shrink-0 object-contain"
          :style="stickerStyle(index)"
        />
        <span class="flex min-w-0 flex-1 flex-col leading-tight">
          <span class="font-semibold">{{ run.boss }}</span>
          <span class="text-sm tabular-nums">
            Stage {{ run.stage }} · {{ DROP_TYPE[run.boss] }}
          </span>
        </span>
        <span class="set-once-closed text-sm underline underline-offset-3">Change</span>
        <span class="set-once-open text-sm underline underline-offset-3">Done</span>
      </summary>
      <div class="flex flex-col gap-4 pt-3">
        <div class="flex flex-col gap-2">
          <span class="field-label">Boss</span>
          <TapGroup
            label="Boss"
            variant="box"
            :options="BOSS_OPTIONS"
            :selected="run.boss"
            @pick="emit('defaults', { boss: $event as RunDefaults['boss'] })"
          />
        </div>
        <div class="flex flex-col gap-2">
          <label :for="`stage-${index}`" class="field-label"> Stage </label>
          <!-- A pencilled ruler: the native range keeps keys and drag, the numerals mark its ticks. -->
          <div class="flex flex-col">
            <input
              :id="`stage-${index}`"
              type="range"
              min="1"
              max="9"
              step="1"
              :value="run.stage"
              class="ruler focus"
              @input="
                emit('defaults', { stage: Number(($event.target as HTMLInputElement).value) })
              "
            />
            <p class="ruler-marks" aria-hidden="true">
              <span v-for="n in 9" :key="n" :class="n === run.stage && 'ruler-on'">{{ n }}</span>
            </p>
          </div>
        </div>
      </div>
    </details>

    <label v-if="run.stage !== 9" class="flex min-h-11 items-center gap-2">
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
      class="focus min-h-11 self-start text-sm underline underline-offset-3"
      @click="noteOpen = true"
    >
      Add note
    </button>
    <input
      v-else
      type="text"
      class="input-line"
      placeholder="Note (event, update, anything unusual)"
      aria-label="Note"
      :value="run.note"
      @input="emit('update', { note: ($event.target as HTMLInputElement).value })"
    />
  </StickyNote>
</template>
