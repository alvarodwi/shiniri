<script setup lang="ts">
// The tapes under a PrintViewer shared by Costumes and Database: ‹ Close › and "n of N".
defineProps<{ pos: number; total: number; noun: string }>()
defineEmits<{ step: [by: number]; close: [] }>()
</script>

<template>
  <div>
    <div class="flex items-center justify-center gap-3">
      <button
        type="button"
        class="btn-tape focus min-w-11"
        :disabled="pos <= 1"
        :aria-label="`Previous ${noun}`"
        @click="$emit('step', -1)"
      >
        ‹
      </button>
      <button type="button" class="btn-tape focus" @click="$emit('close')">Close</button>
      <button
        type="button"
        class="btn-tape focus min-w-11"
        :disabled="pos >= total"
        :aria-label="`Next ${noun}`"
        @click="$emit('step', 1)"
      >
        ›
      </button>
    </div>
    <p class="viewer-count mt-2 text-center text-sm tabular-nums">{{ pos }} of {{ total }}</p>
  </div>
</template>

<style scoped>
.viewer-count {
  color: #cfc2a8;
}
</style>
