<script setup lang="ts">
import { ref, watch } from 'vue'

// A tilted photo print for the Costumes and Database grids. Sits inside the page's button; the
// default slot is the corner sticker. A missing file shows the dashed slot with `fallback`.
const props = defineProps<{ src: string | null; fallback: string; tilt: Record<string, string> }>()

const broken = ref(false)
watch(
  () => props.src,
  () => (broken.value = false),
)
</script>

<template>
  <span class="print-tile relative block" :style="tilt">
    <img
      v-if="src && !broken"
      :src="src"
      alt=""
      loading="lazy"
      class="print photo-sticker block aspect-[2/3] w-full object-[50%_12%]"
      @error="broken = true"
    />
    <span
      v-else
      class="photo-slot ink-soft grid aspect-[2/3] w-full place-items-center p-3 text-center text-sm italic"
    >
      {{ fallback }}
    </span>
    <slot />
  </span>
</template>

<style>
/* Unscoped and rooted at the tile: a scoped :global(button:hover) .print leaked a bare
   button:hover rule onto every button, tilting the Costumes viewer card on hover. */
.print-tile .print {
  transition:
    transform 240ms cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 240ms ease-out;
}
/* Hover only where a pointer hovers, so a touch never leaves the last print lifted. */
@media (hover: hover) {
  button:hover > .print-tile .print {
    box-shadow: 0 6px 10px rgb(0 0 0 / 0.3);
    transform: translateY(-3px) rotate(calc(var(--tilt, 0deg) * 0.3));
  }
}
button:focus-visible > .print-tile .print {
  box-shadow: 0 6px 10px rgb(0 0 0 / 0.3);
  transform: translateY(-3px) rotate(calc(var(--tilt, 0deg) * 0.3));
}
/* A grid button that opts in rings the print itself, which follows its tilt, not the button box. */
.print-focus:focus-visible > .print-tile .print {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  .print-tile .print {
    transition: none;
  }
}
</style>
