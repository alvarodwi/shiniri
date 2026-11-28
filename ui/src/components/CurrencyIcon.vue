<script setup lang="ts">
// A currency's in-game icon inline in running text; alt carries the name for screen readers.
defineProps<{ currency: string; alt: string }>()
const base = import.meta.env.BASE_URL
</script>

<template>
  <img
    :src="`${base}img/items/currencies/${currency}.webp`"
    :alt="alt"
    class="inline-block size-5 align-text-bottom"
  />
</template>
