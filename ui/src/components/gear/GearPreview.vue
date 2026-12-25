<script setup lang="ts">
import { classArt, corpArt, gearArt } from '@/services/art/art'
import { SLOTS } from '@/types/gear'
import type { ClassType, Manufacturer, Slot } from '@/types/gear'
import { stickerStyle } from '@/utils/sticker'

// The piece as an inventory tile: the art as a die-cut sticker straight on the paper (no well), with manufacturer and
// class as two badges down its left edge. Empty, it is a dashed pencil outline. In the picker each
// badge shows as soon as its half is picked; with `count` it is a stack in the Equip inventory, the count on a label sticker.
const props = defineProps<{
  manufacturer: Manufacturer | null
  classType: ClassType | null
  slotType: Slot | null
  count?: number
  // The caller announces the piece itself (a card with several previews), so no live region here.
  quiet?: boolean
}>()

const badge = { width: 'clamp(1.1rem, 25cqw, 1.6rem)', height: 'clamp(1.1rem, 25cqw, 1.6rem)' }

const name = () =>
  props.manufacturer && props.classType && props.slotType
    ? `${props.manufacturer} ${props.classType} ${props.slotType}`
    : 'No piece picked yet'
</script>

<template>
  <div
    class="[container-type:inline-size] relative grid aspect-square place-items-center rounded-[3px]"
    :class="!(slotType && classType) && 'rule border-2 border-dashed'"
  >
    <!-- Tilt by slot, so a piece always sits the same way; right-aligned to clear the badge column. -->
    <img
      v-if="classType && slotType"
      :src="gearArt(classType, slotType)"
      alt=""
      class="sticker me-[2cqw] size-[min(4.75rem,68cqw)] justify-self-end object-contain"
      :style="stickerStyle(SLOTS.indexOf(slotType) + 2)"
    />
    <!-- Badges and art scale with the tile, so a small tile keeps the art clear of them. -->
    <!-- Ink glyph stickers like a picked tap; object-contain fits tall marks (Missilis). -->
    <div class="absolute top-1.5 left-1.5 flex flex-col gap-1.5" aria-hidden="true">
      <img
        v-if="manufacturer"
        :src="corpArt(manufacturer)"
        alt=""
        :title="manufacturer"
        class="glyph-sticker object-contain"
        :style="{ ...badge, rotate: '-8deg' }"
      />
      <img
        v-if="classType"
        :src="classArt(classType)"
        alt=""
        :title="classType"
        class="glyph-sticker object-contain"
        :style="{ ...badge, rotate: '6deg' }"
      />
    </div>
    <span
      v-if="count !== undefined"
      class="count-sticker absolute -right-1.5 -bottom-1.5 px-1.5 text-base font-semibold"
      :style="{ rotate: slotType && SLOTS.indexOf(slotType) % 2 ? '5deg' : '-6deg' }"
      aria-hidden="true"
      >×{{ count }}</span
    >
    <span v-if="count === undefined && !quiet" class="sr-only" role="status">{{ name() }}</span>
    <span v-else-if="count !== undefined" class="sr-only">{{ name() }}, {{ count }} unused</span>
  </div>
</template>
