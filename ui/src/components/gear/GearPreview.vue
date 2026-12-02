<script setup lang="ts">
import { classArt, corpArt, gearArt } from './art'
import Glyph from './Glyph.vue'

import type { ClassType, Manufacturer, Slot } from '@/types/gear'

// The picked piece as an inventory tile: the art, with manufacturer and class as two badges down
// its left edge. Each badge shows as soon as its half is picked; the full name is screen-reader text.
const props = defineProps<{
  manufacturer: Manufacturer | null
  classType: ClassType | null
  slotType: Slot | null
}>()

const name = () =>
  props.manufacturer && props.classType && props.slotType
    ? `${props.manufacturer} ${props.classType} ${props.slotType}`
    : 'No piece picked yet'
</script>

<template>
  <div
    class="relative grid aspect-square place-items-center border-2"
    :class="slotType && classType ? 'border-[var(--pick)] bg-[var(--well)]' : 'rule border-dashed'"
  >
    <img
      v-if="classType && slotType"
      :src="gearArt(classType, slotType)"
      alt=""
      class="size-[4.5rem] object-contain"
    />
    <div class="absolute top-1 left-1 flex flex-col gap-1">
      <Glyph v-if="manufacturer" :src="corpArt(manufacturer)" :title="manufacturer" />
      <Glyph v-if="classType" :src="classArt(classType)" :title="classType" />
    </div>
    <span class="sr-only" role="status">{{ name() }}</span>
  </div>
</template>
