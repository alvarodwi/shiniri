<script setup lang="ts">
// The joke line shown after a save that produced an Overcore row. Brass chop edge, no shadow.
defineProps<{ text: string }>()
</script>

<template>
  <div role="status" class="border-gold flex items-start gap-3 border-2 border-l-8 px-3 py-3">
    <span
      class="i-ph-warning-diamond-duotone text-gold mt-0.5 shrink-0 text-3xl"
      aria-hidden="true"
    />
    <div>
      <p class="text-gold text-sm font-bold tracking-widest uppercase">Overcore</p>
      <p class="text-lg leading-snug font-bold">{{ text }}</p>
    </div>
  </div>
</template>
