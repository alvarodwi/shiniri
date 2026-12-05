<script setup lang="ts">
// The joke line shown after a save that produced an Overcore row, pencilled in the margin on a blue
// note (DESIGN.md, the Pencil Rule).
import StickyNote from '@/components/StickyNote.vue'

defineProps<{ text: string }>()
</script>

<template>
  <StickyNote color="blue" :index="1" remark role="status" class="stick-on font-hand self-start">
    <p class="pt-1 text-sm">Overcore</p>
    <p class="text-lg leading-snug">{{ text }}</p>
  </StickyNote>
</template>
