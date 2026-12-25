<script setup lang="ts">
// One attribute icon (manufacturer, class, weapon, element or burst) in a square box that the
// parent sizes (give it a width and a height). The glyph is centred and sized by what is actually drawn, not by its canvas.
// `chip` puts a dark hexagon behind it, for the white glyphs that are made for a dark ground.
import { computed, ref, watch } from 'vue'

import { measureIcon, placement, type Glyph } from '@/services/nikke/iconFit'

const props = withDefaults(defineProps<{ src: string; alt?: string; chip?: boolean }>(), {
  alt: '',
  chip: false,
})

const glyph = ref<Glyph | null>(null)
watch(
  () => props.src,
  async (src) => {
    glyph.value = null
    const measured = await measureIcon(src)
    // The icon may have changed while this one loaded.
    if (src === props.src) glyph.value = measured
  },
  { immediate: true },
)
// A chip leaves a margin round the glyph; the coloured hexes fill their box.
const place = computed(() => (glyph.value ? placement(glyph.value, props.chip ? 0.58 : 1) : null))
</script>

<template>
  <span class="attr-icon" :class="{ chip }">
    <img
      :src="src"
      :alt="alt"
      draggable="false"
      :class="place ? 'placed' : 'fallback'"
      :style="place ?? undefined"
    />
  </span>
</template>

<style scoped>
.attr-icon {
  position: relative;
  display: block;
}
/* Same pointy-top hexagon as the coloured icons; the rim is a percentage so it scales with the box. */
.chip::before,
.chip::after {
  content: '';
  position: absolute;
  inset: 0 6.7%;
  clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
  background: var(--keyline);
}
.chip::after {
  inset: 5% 11%;
  background: var(--sepia);
}
.placed,
.fallback {
  z-index: 1;
}
.placed {
  position: absolute;
  max-width: none;
}
.fallback {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
