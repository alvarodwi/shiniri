<script setup lang="ts">
import { computed } from 'vue'

import { classArt, corpArt } from './art'
import GearPreview from './GearPreview.vue'
import Glyph from './Glyph.vue'

import TapGroup from '@/components/TapGroup.vue'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

// One piece of gear: a header line names it (or what is still missing; the default slot leads it),
// beside a small preview, then slot, manufacturer and class each get a labelled row. `lockSlot` hides the slot row (the boss
// decides it); `lockManufacturer` swaps that row for a fixed line (a furnace result is always the
// target's).
const props = defineProps<{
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

const AND = new Intl.ListFormat('en', { type: 'conjunction' })
const missing = computed(() =>
  [
    !props.slotType && 'slot',
    !props.manufacturer && 'manufacturer',
    !props.classType && 'class',
  ].filter((m) => m !== false),
)
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-center gap-3 pb-1">
      <GearPreview
        class="w-16 shrink-0"
        :manufacturer="manufacturer"
        :class-type="classType"
        :slot-type="slotType"
      />
      <!-- The preview announces the piece itself, so this line is for eyes only. -->
      <p class="flex min-w-0 flex-col gap-0.5 leading-tight" aria-hidden="true">
        <span class="flex items-baseline gap-2"
          ><slot /><span class="field-label">{{ label }}</span></span
        >
        <span v-if="!missing.length" class="font-semibold">
          {{ manufacturer }} {{ classType }} {{ slotType }}
        </span>
        <span v-else class="text-sm">Pick the {{ AND.format(missing) }}.</span>
      </p>
    </div>

    <!-- Taps pack left, so a label shares its row's line whenever the row fits beside it. -->
    <div v-if="!lockSlot" class="flex flex-wrap items-center gap-x-3">
      <span class="field-label">Slot</span>
      <TapGroup
        variant="box"
        :label="`${label} slot`"
        :options="SLOT_OPTIONS"
        :selected="slotType"
        @pick="emit('pick', { slot: $event as Slot })"
      />
    </div>

    <div class="flex flex-wrap items-center gap-x-3">
      <span class="field-label">Manufacturer</span>
      <p v-if="lockManufacturer" class="flex min-h-11 items-center gap-2">
        <Glyph v-if="manufacturer" :src="corpArt(manufacturer)" />
        <span :class="!manufacturer && 'text-sm italic'">
          {{ manufacturer ?? 'Pick the target first' }}
        </span>
      </p>
      <TapGroup
        v-else
        variant="glyph"
        :label="`${label} manufacturer`"
        :options="MAKERS"
        :selected="manufacturer"
        @pick="emit('pick', { manufacturer: $event as Manufacturer })"
      />
    </div>

    <div class="flex flex-wrap items-center gap-x-3">
      <span class="field-label">Class</span>
      <TapGroup
        variant="glyph"
        :label="`${label} class`"
        :options="CLASSES"
        :selected="classType"
        @pick="emit('pick', { classType: $event as ClassType })"
      />
    </div>
  </div>
</template>
