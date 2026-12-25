<script setup lang="ts">
// A game icon as a small die-cut ink sticker (app.css `.glyph-sticker`), tilted by `index` from the
// fixed sticker list, like the GearPreview badges and a picked glyph tap.
import { stickerStyle } from '@/utils/sticker'

withDefaults(defineProps<{ src: string; title?: string; index?: number }>(), {
  title: undefined,
  index: 0,
})
</script>

<template>
  <img
    :src="src"
    alt=""
    :title="title"
    class="glyph-sticker size-6 shrink-0 object-contain"
    :style="{ ...stickerStyle(index), rotate: 'calc(var(--tilt) / 2)' }"
    aria-hidden="true"
  />
</template>
