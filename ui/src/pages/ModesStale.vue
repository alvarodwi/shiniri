<script setup lang="ts">
import { formatDate } from '@/services/stats/format'

defineProps<{ stale: string; reading: boolean }>()
defineEmits<{ refresh: [] }>()
</script>

<template>
  <p class="ink-soft flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    Floors last pooled on {{ formatDate(stale) }}.
    <button
      type="button"
      class="btn-tape focus disabled:opacity-45"
      :disabled="reading"
      @click="$emit('refresh')"
    >
      {{ reading ? 'Reading…' : 'Refresh' }}
    </button>
  </p>
</template>
