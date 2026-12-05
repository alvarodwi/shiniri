<script setup lang="ts">
import { currencyArt } from '@/components/gear/art'
import { CURRENCY, type Resource } from '@/services/outpost/outpost'

// A figure led by the currency icon of its resource. The icon stays with its number when a line
// wraps. `alt` names the currency when no label nearby does.
defineProps<{ resource: Resource; value: string; alt?: string }>()
</script>

<template>
  <span class="inline-flex items-center gap-1">
    <img
      :src="currencyArt(CURRENCY[resource])"
      :alt="alt ?? ''"
      class="sticker-sm size-4 object-contain"
    />
    {{ value }}
  </span>
</template>
