<script setup lang="ts">
import { classArt, corpArt } from './art'
import GearPreview from './GearPreview.vue'
import Glyph from './Glyph.vue'

import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

// One piece of gear: manufacturer, class and slot as three short rows beside the preview.
// `lockSlot` hides the slot row (the boss decides it); `lockManufacturer` swaps that row for a
// fixed label (a furnace result is always the target's).
defineProps<{
  manufacturer: Manufacturer | null
  classType: ClassType | null
  slotType: Slot | null
  label: string
  lockSlot?: boolean
  lockManufacturer?: boolean
}>()
const emit = defineEmits<{
  pick: [patch: { manufacturer?: Manufacturer; classType?: ClassType; slot?: Slot }]
}>()

// The glyphs are white: inverted on paper, and again on the selected fill in dark mode.
const TAP = 'focus press rule grid min-h-11 place-items-center border'
const on = (picked: boolean) =>
  picked ? 'tap-pick dark:[&_img]:invert' : '[&_img]:invert dark:[&_img]:invert-0'
</script>

<template>
  <div class="grid grid-cols-[5.75rem_1fr] items-start gap-x-3 gap-y-1">
    <GearPreview :class-type="classType" :slot-type="slotType" />
    <div class="flex flex-col gap-1">
      <div
        v-if="lockManufacturer"
        class="rule flex min-h-11 items-center gap-2 border px-2 text-sm"
        :class="manufacturer ? '' : 'ink-soft'"
      >
        <Glyph v-if="manufacturer" :src="corpArt(manufacturer)" />
        {{ manufacturer ?? 'Pick the target first' }}
      </div>
      <div v-else role="group" :aria-label="`${label} manufacturer`" class="grid grid-cols-5 gap-1">
        <button
          v-for="m in MANUFACTURERS"
          :key="m"
          type="button"
          :aria-label="m"
          :title="m"
          :aria-pressed="manufacturer === m"
          :class="[TAP, on(manufacturer === m)]"
          @click="emit('pick', { manufacturer: m })"
        >
          <img :src="corpArt(m)" alt="" class="size-6 object-contain" />
        </button>
      </div>
      <div role="group" :aria-label="`${label} class`" class="grid grid-cols-3 gap-1">
        <button
          v-for="c in CLASS_TYPES"
          :key="c"
          type="button"
          :aria-label="c"
          :title="c"
          :aria-pressed="classType === c"
          :class="[TAP, on(classType === c)]"
          @click="emit('pick', { classType: c })"
        >
          <img :src="classArt(c)" alt="" class="size-6 object-contain" />
        </button>
      </div>
    </div>
    <div
      v-if="!lockSlot"
      role="group"
      :aria-label="`${label} slot`"
      class="col-span-2 mt-1 grid grid-cols-4 gap-1"
    >
      <button
        v-for="s in SLOTS"
        :key="s"
        type="button"
        :aria-pressed="slotType === s"
        :class="[TAP, 'text-sm', slotType === s ? 'tap-pick font-bold' : '']"
        @click="emit('pick', { slot: s })"
      >
        {{ s }}
      </button>
    </div>
    <p
      class="col-span-2 mt-1 text-sm"
      role="status"
      :class="manufacturer && classType && slotType ? '' : 'ink-soft'"
    >
      {{
        manufacturer && classType && slotType
          ? `${manufacturer} ${classType} ${slotType}`
          : (slotType ?? 'Pick a manufacturer, class and slot')
      }}
    </p>
  </div>
</template>
