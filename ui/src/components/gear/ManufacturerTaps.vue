<script setup lang="ts">
import { corpArt } from './art'
import Glyph from './Glyph.vue'

import { MANUFACTURERS } from '@/types/gear'
import type { Manufacturer } from '@/types/gear'

const props = withDefaults(
  defineProps<{
    modelValue: Manufacturer | null
    label: string
    options?: readonly Manufacturer[]
  }>(),
  { options: () => MANUFACTURERS },
)
const emit = defineEmits<{ 'update:modelValue': [value: Manufacturer] }>()
</script>

<template>
  <div
    role="group"
    :aria-label="label"
    class="grid gap-1"
    :style="{ gridTemplateColumns: `repeat(${props.options.length}, 1fr)` }"
  >
    <button
      v-for="m in props.options"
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
