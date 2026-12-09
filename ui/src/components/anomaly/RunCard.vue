<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import GearGrid from './GearGrid.vue'
import ModuleTaps from './ModuleTaps.vue'

import { bossArt } from '@/components/gear/art'
import GearPreview from '@/components/gear/GearPreview.vue'
import StickyNote from '@/components/StickyNote.vue'
import TapGroup from '@/components/TapGroup.vue'
import { isRunComplete, needsGear } from '@/services/anomaly/anomalyRows'
import { BOSSES, DROP_TYPE } from '@/types/anomaly'
import type { AnomalyRun, RunDefaults } from '@/types/anomaly'
import type { Slot } from '@/types/gear'
import { stickerStyle } from '@/utils/sticker'

const props = defineProps<{ run: AnomalyRun; index: number; touched: boolean }>()
const emit = defineEmits<{
  defaults: [patch: Partial<RunDefaults>]
  update: [patch: Partial<AnomalyRun>]
}>()

const noteOpen = ref(props.run.note !== '')
const BOSS_OPTIONS = BOSSES.map((b) => ({ value: b, label: b }))
const STAGE_OPTIONS = Array.from({ length: 9 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}))
const DROP_OPTIONS = [
  { value: 'dropped', label: 'Dropped' },
  { value: 'none', label: 'No drop' },
]
const done = computed(() => isRunComplete(props.run))

// A picked piece folds to one line after a beat, so the last pick is seen, and reopens on tap
// (the Gear page's sacrifice rows work the same way).
const gearFolded = ref(false)
watch(
  () => props.run.gear,
  (gear) => {
    if (!gear) return (gearFolded.value = false)
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    setTimeout(() => (gearFolded.value = !!props.run.gear), calm ? 0 : 700)
  },
)
const gearLine = computed(() =>
  [props.run.gear?.manufacturer, props.run.gear?.classType, DROP_TYPE[props.run.boss]].join(' '),
)
const state = computed(() => {
  const mods = `${props.run.modules} ${props.run.modules === 1 ? 'module' : 'modules'}`
  return `${props.run.stage === 9 || props.run.dropped ? 'Dropped' : 'No drop'} · ${mods}`
})
</script>

<template>
  <!-- Colour follows page order, so runs start one along from the Day note; done turns mint. -->
  <StickyNote
    :id="`run-${index + 1}`"
    :index="index + 1"
    :color="done ? 'mint' : undefined"
    class="flex scroll-mb-32 flex-col gap-4"
    :aria-label="`Run ${index + 1}`"
  >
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
            Stage {{ run.stage }} · drops {{ DROP_TYPE[run.boss] }}
          </span>
          <span v-if="done" class="text-sm tabular-nums" :class="!touched && 'italic'">
            <span class="i-ph-check-bold align-text-bottom" aria-hidden="true" /> {{ state }}
          </span>
        </span>
        <span
          class="set-once-closed inline-flex min-h-11 items-center text-sm underline underline-offset-3"
          >Change<span class="i-ph-caret-down align-text-bottom" aria-hidden="true"
        /></span>
        <span
          class="set-once-open inline-flex min-h-11 items-center text-sm underline underline-offset-3"
          >Done<span class="i-ph-caret-up align-text-bottom" aria-hidden="true"
        /></span>
      </summary>
      <div class="flex flex-col gap-4 pt-3">
        <div class="flex flex-col gap-2">
          <span class="field-label">Boss</span>
          <TapGroup
            class="tap-outlined"
            label="Boss"
            variant="box"
            :options="BOSS_OPTIONS"
            :selected="run.boss"
            @pick="emit('defaults', { boss: $event as RunDefaults['boss'] })"
          />
        </div>
        <div class="flex flex-col gap-2">
          <span class="field-label">Stage {{ run.stage }}</span>
          <TapGroup
            class="tap-outlined"
            label="Stage"
            variant="box"
            :options="STAGE_OPTIONS"
            :selected="String(run.stage)"
            @pick="emit('defaults', { stage: Number($event) })"
          />
        </div>
      </div>
    </details>

    <TapGroup
      v-if="run.stage !== 9"
      label="Drop"
      class="tap-outlined"
      :options="DROP_OPTIONS"
      :selected="run.dropped ? 'dropped' : 'none'"
      @pick="emit('update', { dropped: $event === 'dropped' })"
    />

    <ModuleTaps
      :model-value="run.modules"
      @update:model-value="emit('update', { modules: $event })"
    />

    <template v-if="needsGear(run)">
      <button
        v-if="gearFolded && run.gear"
        type="button"
        class="focus flex min-h-11 w-full items-center gap-3 text-left"
        :aria-label="`Edit gear: ${gearLine}`"
        @click="gearFolded = false"
      >
        <GearPreview
          class="w-12 shrink-0"
          :manufacturer="run.gear.manufacturer"
          :class-type="run.gear.classType"
          :slot-type="DROP_TYPE[run.boss] as Slot"
          quiet
        />
        <span class="min-w-0 flex-1 font-semibold">{{ gearLine }}</span>
        <span class="field-label">Edit</span>
      </button>
      <GearGrid
        v-else
        :model-value="run.gear"
        :piece="DROP_TYPE[run.boss] as Slot"
        @update:model-value="emit('update', { gear: $event })"
      />
    </template>

    <button
      v-if="!noteOpen"
      type="button"
      class="btn-tape focus self-start"
      @click="noteOpen = true"
    >
      <span class="tape-emoji rotate-8" aria-hidden="true">🗒️</span>Add note
    </button>
    <input
      v-else
      type="text"
      class="input-line"
      placeholder="Note"
      aria-label="Note"
      :value="run.note"
      @input="emit('update', { note: ($event.target as HTMLInputElement).value })"
    />
  </StickyNote>
</template>
