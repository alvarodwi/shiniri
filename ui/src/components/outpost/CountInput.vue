<script setup lang="ts">
import { settle, wholeUpTo } from '@/services/outpost/outpost'

// A whole count from 0 to `max`, empty for none. What was typed is kept as a clean count, and the
// field is reset to it on blur (`settle`). `aria-label` and other attributes land on the input.
defineProps<{ max: number }>()
const count = defineModel<number | undefined>()
</script>

<template>
  <input
    :value="count || ''"
    type="number"
    inputmode="numeric"
    min="0"
    :max="max"
    step="1"
    placeholder="0"
    class="input-line w-full"
    @input="count = wholeUpTo(($event.target as HTMLInputElement).valueAsNumber, max)"
    @change="settle($event.target as HTMLInputElement, count ?? null)"
  />
</template>
