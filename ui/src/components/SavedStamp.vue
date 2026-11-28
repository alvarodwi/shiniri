<script setup lang="ts">
// The seal-check line after a save. Put a :key on it that changes per save so the stamp replays.
</script>

<template>
  <p role="status" class="stamp-in text-seal dark:text-gold flex items-center gap-2 py-1">
    <span class="i-ph-seal-check-duotone text-2xl" aria-hidden="true" />
    <span class="ink"><slot /></span>
  </p>
</template>
