<script setup lang="ts">
import GlossText from '@/components/GlossText.vue'
import NikkePicker from '@/components/nikke/NikkePicker.vue'
import TapGroup from '@/components/TapGroup.vue'
import type { Nikke } from '@/services/nikke/nikkeDatabase'

// The rate-up pick of Event and Extra's Free Pulls: one Nikke, from the live banner's rate-up or,
// once the owner asks, every Nikke. The pool switch shows only while a banner is live on the date.
defineProps<{ pool: Nikke[]; name: string; locked: boolean }>()
const showAll = defineModel<boolean>('showAll', { required: true })
const emit = defineEmits<{ pick: [name: string] }>()

const POOL_OPTIONS = [
  { value: 'live', label: 'Live banner' },
  { value: 'all', label: 'All Nikke' },
]
</script>

<template>
  <div class="flex items-center justify-between gap-3 pt-1">
    <h3 class="field-label"><GlossText text="Rate-up" hover /></h3>
    <TapGroup
      v-if="locked || showAll"
      label="Rate-up pool"
      variant="underline"
      :options="POOL_OPTIONS"
      :selected="showAll ? 'all' : 'live'"
      @pick="showAll = $event === 'all'"
    />
  </div>
  <NikkePicker
    single
    :nikkes="pool"
    :model-value="name ? [name] : []"
    @update:model-value="emit('pick', $event[0] ?? '')"
  />
</template>
