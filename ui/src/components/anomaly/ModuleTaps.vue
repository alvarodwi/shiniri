<script setup lang="ts">
import { rockArt } from '@/components/gear/art'
import TapGroup from '@/components/TapGroup.vue'
import type { ModuleCount } from '@/types/anomaly'
import { stickerStyle } from '@/utils/sticker'

defineProps<{ modelValue: ModuleCount }>()
const emit = defineEmits<{ 'update:modelValue': [value: ModuleCount] }>()
const options = [0, 1, 2, 3].map((n) => ({ value: String(n), label: String(n) }))
</script>

<template>
  <!-- Four numerals fit beside the label, so they share its line. -->
  <div class="flex flex-wrap items-center gap-x-3">
    <p class="flex items-center gap-2">
      <span class="field-label relative z-1">Modules</span>
      <img :src="rockArt" alt="" class="sticker -my-1 size-7" :style="stickerStyle(3)" />
    </p>
    <TapGroup
      class="tap-outlined"
      label="Modules"
      variant="box"
      :options="options"
      :selected="String(modelValue)"
      @pick="emit('update:modelValue', Number($event) as ModuleCount)"
    />
  </div>
</template>
