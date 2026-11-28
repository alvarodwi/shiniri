<script setup lang="ts">
import { corpArt } from './art'
import Glyph from './Glyph.vue'

import { MANUFACTURERS } from '@/types/gear'
import type { Manufacturer } from '@/types/gear'

defineProps<{ modelValue: Manufacturer | null; label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: Manufacturer] }>()
</script>

<template>
  <div role="group" :aria-label="label" class="grid grid-cols-5 gap-1">
    <button
      v-for="m in MANUFACTURERS"
      :key="m"
      type="button"
      :aria-pressed="modelValue === m"
      class="focus press rule flex min-h-14 flex-col items-center justify-center gap-1 border text-[11px] font-semibold"
      :class="modelValue === m ? 'tap-pick' : ''"
      @click="emit('update:modelValue', m)"
    >
      <Glyph :src="corpArt(m)" />{{ m }}
    </button>
  </div>
</template>
