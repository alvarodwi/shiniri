<script setup lang="ts">
import { rockArt } from '@/components/gear/art'
import TapGroup from '@/components/TapGroup.vue'
import type { ModuleCount } from '@/types/anomaly'

defineProps<{ modelValue: ModuleCount }>()
const emit = defineEmits<{ 'update:modelValue': [value: ModuleCount] }>()
const options = [0, 1, 2, 3].map((n) => ({ value: String(n), label: String(n) }))
</script>

<template>
  <div class="flex flex-col gap-2">
    <p class="flex items-center gap-1.5 text-sm font-semibold">
      <img :src="rockArt" alt="" class="size-6" />Modules
    </p>
    <TapGroup
      label="Modules"
      :options="options"
      :selected="String(modelValue)"
      @pick="emit('update:modelValue', Number($event) as ModuleCount)"
    />
  </div>
</template>
