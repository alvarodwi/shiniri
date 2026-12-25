<script setup lang="ts">
import TapGroup from '@/components/TapGroup.vue'
import { corpArt } from '@/services/art/art'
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
const tiles = () => props.options.map((m) => ({ value: m, label: m, icon: corpArt(m) }))
</script>

<template>
  <TapGroup
    variant="glyph"
    :label="label"
    :options="tiles()"
    :selected="modelValue"
    @pick="emit('update:modelValue', $event as Manufacturer)"
  />
</template>
