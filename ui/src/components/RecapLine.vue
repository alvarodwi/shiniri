<script setup lang="ts">
import type { Art } from '@/components/gear/art'
import GearGlyph from '@/components/gear/GearGlyph.vue'
import type { RecapRow } from '@/services/recap/recap'

// A ledger line: the change is the loudest thing on it; the game art is a big sticker stuck over the note's edge.
defineProps<{ row: RecapRow; art?: Art; index: number }>()
</script>

<template>
  <li class="row">
    <span class="delta-cell"
      ><span class="delta" :class="{ long: row.change.length > 7 }">{{ row.change }}</span
      ><span v-if="row.unit" class="unit text-sm">{{ row.unit }}</span></span
    >
    <span class="flex flex-col pb-1" :class="{ 'pr-11': art }">
      <span class="text-sm">{{ row.label }}</span>
      <span v-if="row.value !== null" class="ink-soft text-sm">now {{ row.value }}</span>
    </span>
    <span v-if="art" class="art" :class="{ glyph: art.white }">
      <GearGlyph v-if="art.white" :src="art.src" :index="index" />
      <img v-else :src="art.src" alt="" class="color-art" />
    </span>
  </li>
</template>

<style scoped>
.row {
  position: relative;
  /* Every row shares its list's figure column, so the labels keep one left edge. */
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: baseline;
  padding-block: 7px;
}
.delta-cell {
  white-space: nowrap;
}
.unit {
  margin-left: 0.3em;
}
.delta {
  font-family: 'Zen Old Mincho', Literata, serif;
  font-size: 2.25rem;
  line-height: 1.1;
  font-variant-numeric: tabular-nums lining-nums;
}
.delta.long {
  font-size: 1.25rem;
}
.art {
  position: absolute;
  right: -14px;
  top: 50%;
  translate: 0 -50%;
  width: 3.5rem;
  height: 3.5rem;
  pointer-events: none;
}
/* An inked glyph is solid ink, so it sits smaller than colour art or it outweighs the figure. */
.art.glyph {
  right: -8px;
  width: 2.5rem;
  height: 2.5rem;
}
.art :deep(img) {
  width: 100%;
  height: 100%;
}
.color-art {
  object-fit: contain;
  rotate: calc(var(--tilt, 3deg) * 3);
  filter: drop-shadow(1.5px 0 0 var(--keyline)) drop-shadow(-1.5px 0 0 var(--keyline))
    drop-shadow(0 1.5px 0 var(--keyline)) drop-shadow(0 -1.5px 0 var(--keyline))
    drop-shadow(0 3px 3px rgb(0 0 0 / 0.25));
}
</style>
