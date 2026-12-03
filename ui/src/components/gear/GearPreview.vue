<script setup lang="ts">
import { classArt, corpArt, gearArt } from './art'
import Glyph from './Glyph.vue'

import type { ClassType, Manufacturer, Slot } from '@/types/gear'

// The piece as an inventory tile: the art, with manufacturer and class as two badges down its left
// edge. In the picker each badge shows as soon as its half is picked; with `count` it is a stack in
// the Equip inventory, so the brass "picked" edge would mislabel it.
const props = defineProps<{
  manufacturer: Manufacturer | null
  classType: ClassType | null
  slotType: Slot | null
  count?: number
}>()

const badge = { width: 'clamp(1rem, 22cqw, 1.5rem)', height: 'clamp(1rem, 22cqw, 1.5rem)' }

const name = () =>
  props.manufacturer && props.classType && props.slotType
    ? `${props.manufacturer} ${props.classType} ${props.slotType}`
    : 'No piece picked yet'
</script>

<template>
  <div
    class="[container-type:inline-size] relative grid aspect-square place-items-center border-2"
    :class="
      !(slotType && classType)
        ? 'rule border-dashed'
        : count === undefined
          ? 'border-[var(--pick)] bg-[var(--well)]'
          : 'rule bg-[var(--well)]'
    "
  >
    <img
      v-if="classType && slotType"
      :src="gearArt(classType, slotType)"
      alt=""
      class="size-[min(4.5rem,60cqw)] object-contain"
    />
    <!-- Badges and art scale with the tile, so a small tile keeps the art clear of them. -->
    <div class="absolute top-1 left-1 flex flex-col gap-1">
      <Glyph
        v-if="manufacturer"
        :src="corpArt(manufacturer)"
        :title="manufacturer"
        :style="badge"
      />
      <Glyph v-if="classType" :src="classArt(classType)" :title="classType" :style="badge" />
    </div>
    <span
      v-if="count !== undefined"
      class="bg-fascia absolute right-0 bottom-0 px-1.5 text-sm font-bold text-white tabular-nums"
      aria-hidden="true"
      >×{{ count }}</span
    >
    <span v-if="count === undefined" class="sr-only" role="status">{{ name() }}</span>
    <span v-else class="sr-only">{{ name() }}, {{ count }} unused</span>
  </div>
</template>
