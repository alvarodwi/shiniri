<script setup lang="ts">
import CurrencyAmount from '@/components/outpost/CurrencyAmount.vue'
import type { Resource } from '@/services/outpost/outpost'

// What one box pays out, under its count, led by the currency icon.
defineProps<{ resource: Resource; each: string }>()
</script>

<template>
  <span class="ink-soft flex items-center text-xs">
    <CurrencyAmount :resource="resource" :value="each" />
  </span>
</template>
