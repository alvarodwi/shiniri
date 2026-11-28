<script setup lang="ts">
import { classArt, corpArt } from './art'
import GearPreview from './GearPreview.vue'
import Glyph from './Glyph.vue'

import TapGroup from '@/components/TapGroup.vue'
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

const MAKERS = MANUFACTURERS.map((m) => ({ value: m, label: m, icon: corpArt(m) }))
const CLASSES = CLASS_TYPES.map((c) => ({ value: c, label: c, icon: classArt(c) }))
const SLOT_OPTIONS = SLOTS.map((v) => ({ value: v, label: v }))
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
      <TapGroup
        v-else
        variant="icon"
        :label="`${label} manufacturer`"
        :options="MAKERS"
        :selected="manufacturer"
        @pick="emit('pick', { manufacturer: $event as Manufacturer })"
      />
      <TapGroup
        variant="icon"
        :label="`${label} class`"
        :options="CLASSES"
        :selected="classType"
        @pick="emit('pick', { classType: $event as ClassType })"
      />
    </div>
    <TapGroup
      v-if="!lockSlot"
      class="col-span-2 mt-1"
      :label="`${label} slot`"
      :options="SLOT_OPTIONS"
      :selected="slotType"
      @pick="emit('pick', { slot: $event as Slot })"
    />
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
