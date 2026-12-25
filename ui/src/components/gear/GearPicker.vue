<script setup lang="ts">
import { computed } from 'vue'

import GearPreview from './GearPreview.vue'

import TapGroup from '@/components/TapGroup.vue'
import { classArt, corpArt } from '@/services/art/art'
import { CLASS_TYPES, MANUFACTURERS, SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'

// One piece of gear: a header line names it (or what is still missing; the default slot leads it),
// beside a small preview, then slot, manufacturer and class each get a labelled row. `lockSlot` hides the slot row (the boss
// decides it); `lockManufacturer` hides that row (a furnace result is always the target's).
const props = defineProps<{
  manufacturer: Manufacturer | null
  classType: ClassType | null
  slotType: Slot | null
  label: string
  // Names the card in the group labels, so "Slot" is not read the same ten times.
  owner?: string
  lockSlot?: boolean
  lockManufacturer?: boolean
}>()
const emit = defineEmits<{
  pick: [patch: { manufacturer?: Manufacturer; classType?: ClassType; slot?: Slot }]
}>()

const MAKERS = MANUFACTURERS.map((m) => ({ value: m, label: m, icon: corpArt(m) }))
const CLASSES = CLASS_TYPES.map((c) => ({ value: c, label: c, icon: classArt(c) }))
const SLOT_OPTIONS = SLOTS.map((v) => ({ value: v, label: v }))

const group = computed(() => (props.owner ? `${props.owner} ${props.label}` : props.label))
const picked = computed(() =>
  // A locked slot is already the label, so naming it again would repeat it.
  [props.manufacturer, props.classType, !props.lockSlot && props.slotType]
    .filter(Boolean)
    .join(' '),
)
const complete = computed(() => !!props.slotType && !!props.manufacturer && !!props.classType)
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex min-h-[4.75rem] items-center gap-3 pb-1">
      <GearPreview
        class="w-16 shrink-0"
        :manufacturer="manufacturer"
        :class-type="classType"
        :slot-type="slotType"
        quiet
      />
      <!-- The preview announces the piece itself, so this line is for eyes only. -->
      <p class="flex min-w-0 flex-col gap-0.5 leading-tight" aria-hidden="true">
        <span class="flex items-baseline gap-2"
          ><slot /><span class="field-label">{{ label }}</span></span
        >
        <span v-if="complete" class="font-semibold">
          {{ manufacturer }} {{ classType }} {{ slotType }}
        </span>
        <template v-else>
          <span v-if="picked" class="font-semibold">{{ picked }}</span>
        </template>
      </p>
      <slot name="aside" />
    </div>

    <div v-if="!lockSlot" class="flex flex-col">
      <span class="field-label">Slot</span>
      <TapGroup
        variant="box"
        :label="`${group} slot`"
        :options="SLOT_OPTIONS"
        :selected="slotType"
        @pick="emit('pick', { slot: $event as Slot })"
      />
    </div>

    <div v-if="!lockManufacturer" class="flex flex-col">
      <span class="field-label">Manufacturer</span>
      <TapGroup
        variant="glyph"
        :label="`${group} manufacturer`"
        :options="MAKERS"
        :selected="manufacturer"
        @pick="emit('pick', { manufacturer: $event as Manufacturer })"
      />
    </div>

    <div class="flex flex-col">
      <span class="field-label">Class</span>
      <TapGroup
        variant="glyph"
        :label="`${group} class`"
        :options="CLASSES"
        :selected="classType"
        @pick="emit('pick', { classType: $event as ClassType })"
      />
    </div>
  </div>
</template>
