<script setup lang="ts">
import { rockArt } from '@/components/gear/art'
import type { ModuleCount } from '@/types/anomaly'

defineProps<{ modelValue: ModuleCount }>()
const emit = defineEmits<{ 'update:modelValue': [value: ModuleCount] }>()
const counts: ModuleCount[] = [0, 1, 2, 3]
</script>

<template>
  <div class="flex flex-col gap-2">
    <p class="flex items-center gap-1.5 text-sm font-semibold">
      <img :src="rockArt" alt="" class="size-6" />Modules
    </p>
    <div role="group" aria-label="Modules" class="grid grid-cols-4 gap-2">
      <button
        v-for="n in counts"
        :key="n"
        type="button"
        :aria-pressed="modelValue === n"
        class="focus press rule-ink flex min-h-12 items-center justify-center gap-1.5 border text-lg font-semibold tabular-nums"
        :class="modelValue === n ? 'tap-pick' : ''"
        @click="emit('update:modelValue', n)"
      >
        {{ n }}
      </button>
    </div>
  </div>
</template>
