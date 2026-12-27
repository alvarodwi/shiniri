<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import StickyNote from '@/components/StickyNote.vue'
import { artBounds, type Bounds } from '@/utils/artBounds'
import { NOTE_COLORS, type NoteColor } from '@/utils/sticker'

// The card in the Costumes and Database viewers. The front is the full art (the thumbnail when that
// file is missing, then `fallback`), the default slot its extras; the back is a note with the details.
// `index` tilts the note and picks its colour unless `color` does; the mat takes the same colour.
// A page with more around the card sets `--flip-reserve`, the screen height the card leaves free.
const props = withDefaults(
  defineProps<{
    art: string | null
    thumb: string | null
    fallback: string
    label: string
    index: number
    color?: NoteColor
    hint?: string
  }>(),
  { color: undefined, hint: 'right-3 bottom-3' },
)
const flipped = defineModel<boolean>('flipped', { required: true })

const fullBroken = ref(false)
const thumbBroken = ref(false)
const bounds = ref<Bounds | null>(null)
watch([() => props.art, () => props.thumb], () => {
  fullBroken.value = false
  thumbBroken.value = false
  bounds.value = null
})
const small = computed(() => (thumbBroken.value ? null : props.thumb))
// The card's mat is the back note's pastel, so both faces share a colour.
const mat = computed(
  () => `var(--note-${props.color ?? NOTE_COLORS[props.index % NOTE_COLORS.length]})`,
)
// The card is a 2:3 window on a square canvas. Scale the canvas so the figure fills the card's width
// (never below the plain fit, and never so far that a tall figure is more than 1.3 cards high), then
// centre the window on the figure. A figure taller than the card hangs its head from the top edge
// instead, so the face always stays in. Sizes are in card heights.
const artStyle = computed(() => {
  const b = bounds.value
  if (!b) return { height: '100%', left: '50%', top: '0', transform: 'translateX(-50%)' }
  const h = b.bottom - b.top
  const k = Math.max(1, Math.min((0.94 * (2 / 3)) / (b.right - b.left), 1.3 / h))
  const cx = (b.left + b.right) / 2
  const top = h * k > 0.92 ? 4 - b.top * k * 100 : 50 - ((b.top + b.bottom) / 2) * k * 100
  return {
    height: `${k * 100}%`,
    left: `calc(50% - ${cx * k * 100}% * 1.5)`,
    top: `${top}%`,
  }
})
</script>

<template>
  <div class="flip viewer-print" :class="{ flipped }">
    <div class="flip-card">
      <button
        type="button"
        class="flip-face front focus"
        :style="{ '--mat': mat }"
        :inert="flipped"
        :aria-label="`${label}. Show details`"
        @click="flipped = true"
      >
        <img
          v-if="art && !fullBroken"
          :key="art"
          :src="art"
          alt=""
          class="art absolute aspect-square max-w-none"
          :style="artStyle"
          @load="bounds = artBounds($event.target as HTMLImageElement)"
          @error="fullBroken = true"
        />
        <img
          v-else-if="small"
          :src="small"
          alt=""
          class="size-full object-cover object-[50%_12%]"
          @error="thumbBroken = true"
        />
        <span v-else class="ink-soft grid size-full place-items-center p-4 italic">
          {{ fallback }}
        </span>
        <slot />
        <span
          class="count-sticker absolute rotate-2 px-3 py-0.5 text-sm font-bold"
          :class="hint"
          aria-hidden="true"
        >
          Details ↻
        </span>
      </button>
      <StickyNote
        :index="index"
        :color="color"
        class="flip-face back flex flex-col"
        :inert="!flipped"
      >
        <slot name="back" :thumb="small" :thumb-failed="() => (thumbBroken = true)" />
      </StickyNote>
    </div>
  </div>
</template>

<style scoped>
/* The card fills the panel: a 2:3 window onto the square art (the sides are empty canvas), as
   tall as the screen leaves room for, with the Close tape under it. The tilt is a tenth of the
   grid's: a rotated card past the dialog's padding would add a scrollbar, and so would a deep
   perspective while it turns. */
.flip {
  width: min(100%, max(10rem, calc((100dvh - var(--flip-reserve, 7.5rem)) * 2 / 3)));
  aspect-ratio: 2 / 3;
  perspective: 3000px;
  rotate: calc(var(--tilt, 0deg) * 0.05);
}
.flip-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 520ms cubic-bezier(0.16, 1, 0.3, 1);
}
.flipped .flip-card {
  transform: rotateY(180deg);
}
.flip-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  backface-visibility: hidden;
}
.front {
  /* Keeps a slotted z-index: -1 above the mat, behind the art. */
  isolation: isolate;
  --glow: rgb(255 255 255 / 0.55);
  --dot: rgb(0 0 0 / 0.07);
  background:
    radial-gradient(ellipse at 50% 42%, var(--glow), transparent 62%),
    radial-gradient(circle at 1px 1px, var(--dot) 1px, transparent 1.5px) 0 0 / 7px 7px,
    var(--mat, var(--well));
  border: 2px solid var(--keyline);
  border-radius: 2px;
  box-shadow: var(--paper-shadow);
}
:root.dark .front {
  --glow: rgb(255 255 255 / 0.12);
  --dot: rgb(255 255 255 / 0.06);
}
/* The cut-out is a die-cut sticker pressed on the mat: keyline edge, paper shadow. */
.art {
  filter: drop-shadow(2px 0 0 var(--keyline)) drop-shadow(-2px 0 0 var(--keyline))
    drop-shadow(0 2px 0 var(--keyline)) drop-shadow(0 -2px 0 var(--keyline))
    drop-shadow(0 6px 8px rgb(0 0 0 / 0.3));
}
.back {
  transform: rotateY(180deg);
}
@media (prefers-reduced-motion: reduce) {
  .flip-card {
    transition: none;
  }
}
</style>
