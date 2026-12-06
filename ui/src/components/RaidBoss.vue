<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { ridArt } from '@/components/gear/art'
import { findRid } from '@/services/bosses/bosses'
import type { Property } from '@/services/bosses/bosses'
import { useBossesStore } from '@/stores/bossesStore'

// A raid boss's art, or its initial when the lookup can't place it or the file is missing.
// The page styles the slot through its own class on this root.
const props = defineProps<{ name: string; property: Property | null }>()

const store = useBossesStore()
onMounted(() => store.load())

const rid = computed(() => findRid(store.lookup, props.name, props.property))
const broken = ref(false)
watch(rid, () => (broken.value = false))
</script>

<template>
  <span aria-hidden="true">
    <img v-if="rid && !broken" :src="ridArt(rid)" alt="" @error="broken = true" />
    <template v-else>{{ name.trim().charAt(0) }}</template>
  </span>
</template>

<style scoped>
img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
</style>
