<script setup lang="ts">
import { rockArt } from '@/components/gear/art'
import { stickerStyle } from '@/utils/sticker'

defineProps<{ count: number; index?: number }>()
</script>

<template>
  <!-- The rock sticker with its count as a label; the art fades at zero, the number does not. -->
  <span class="relative block shrink-0">
    <img
      :src="rockArt"
      alt=""
      class="sticker size-full object-contain"
      :class="!count && 'opacity-40'"
      :style="stickerStyle(index ?? 3)"
    />
    <span
      aria-hidden="true"
      class="count-sticker absolute -right-1.5 -bottom-1.5 -rotate-6 px-1.5 text-sm font-semibold"
      >×{{ count }}</span
    >
    <span class="sr-only">{{ count }} {{ count === 1 ? 'module' : 'modules' }}</span>
  </span>
</template>
