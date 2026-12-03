<script setup lang="ts">
import CurrencyAmount from '@/components/outpost/CurrencyAmount.vue'
import type { Resource } from '@/services/outpost/outpost'

// "N each" under a box count, led by the currency one box pays out. The icon stays with its number
// when the column is too narrow for the word, which then drops to its own line.
defineProps<{ resource: Resource; each: string }>()
</script>

<template>
  <span class="ink-soft flex flex-wrap items-center gap-x-1 text-xs">
    <CurrencyAmount :resource="resource" :value="each" />
    <span>each</span>
  </span>
</template>
