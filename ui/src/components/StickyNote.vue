<script setup lang="ts">
// A sticky note pressed onto the page, holding one group of related fields (DESIGN.md, Sticky
// note). `.note` re-points the theme variables, so shortcuts inside draw in note ink. `index` picks
// the colour (in page order) and the tilt; `remark` allows the steeper tilt of a margin note,
// which must hold no controls.
import { computed } from 'vue'

import { NOTE_COLORS, noteTilt, type NoteColor } from '@/utils/sticker'

const props = withDefaults(
  defineProps<{ index?: number; color?: NoteColor; remark?: boolean; tag?: string }>(),
  { index: 0, color: undefined, remark: false, tag: 'section' },
)

const COLOR: Record<NoteColor, string> = {
  yellow: 'note-yellow',
  pink: 'note-pink',
  mint: 'note-mint',
  blue: 'note-blue',
  apricot: 'note-apricot',
}
const color = computed(() => COLOR[props.color ?? NOTE_COLORS[props.index % NOTE_COLORS.length]!])
const tilt = computed(() => (props.remark ? noteTilt(props.index) * 4 : noteTilt(props.index)))
</script>

<template>
  <component :is="tag" class="note" :class="color" :style="{ rotate: `${tilt}deg` }">
    <slot />
  </component>
</template>
