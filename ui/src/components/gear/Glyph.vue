<script setup lang="ts">
// The in-game icons are white glyphs, so they sit on a graphite tile to read in both themes.
defineProps<{ src: string; title?: string }>()
</script>

<template>
  <span
    :title="title"
    class="bg-fascia inline-grid size-6 shrink-0 place-items-center"
    aria-hidden="true"
  >
    <img :src="src" alt="" class="size-2/3 object-contain" />
  </span>
</template>
