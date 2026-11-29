<script setup lang="ts">
import { computed, ref } from 'vue'

import { nikkeIcon } from '@/services/nikke/nikkeDatabase'
import type { Nikke } from '@/services/nikke/nikkeDatabase'

// A squad as small icons, the name as the label. A name with no icon (not in NikkeDatabase, or the
// file is missing) shows as text, so who was used is never hidden.
const props = defineProps<{ names: string[]; nikkes: Nikke[] }>()

const byName = computed(() => new Map(props.nikkes.map((n) => [n.name, n])))
const broken = ref(new Set<string>())
const icon = (name: string) => {
  const n = byName.value.get(name)
  return n && !broken.value.has(n.resourceId) ? nikkeIcon(n.resourceId) : null
}
const hide = (name: string) => {
  const n = byName.value.get(name)
  if (n) broken.value = new Set(broken.value).add(n.resourceId)
}
</script>

<template>
  <span class="flex flex-wrap items-center gap-1">
    <template v-for="(name, i) in names" :key="i">
      <img
        v-if="icon(name)"
        :src="icon(name)!"
        :alt="name"
        :title="name"
        class="size-9 object-contain"
        @error="hide(name)"
      />
      <span v-else class="text-xs">{{ name }}</span>
    </template>
  </span>
</template>
